
const APPLICATION_STATUSES = {
    PENDING: "pending",
    ACCEPTED: "accepted",
    REJECTED: "rejected",
    WITHDRAWN: "withdrawn",
};

const TASK_STATUSES = {
    OPEN: "open",
    ASSIGNED: "assigned",
};

function httpError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function isDuplicateError(error) {
    return error && error.code === "P2002";
}

function createApplicationsService(prisma) {
    if (!prisma) {
        throw new Error("A Prisma client must be provided");
    }

    // POST /api/tasks/:id/applications
    async function applyToTask(userId, taskId, message = null) {
        const task = await prisma.task.findUnique({
            where: { id: taskId },
        });

        if (!task) {
            throw httpError(404, "Task not found");
        }

        if (task.ownerId === userId) {
            throw httpError(403, "You cannot apply to your own task");
        }

        if (task.status !== TASK_STATUSES.OPEN) {
            throw httpError(409, "Applications are allowed only for open tasks");
        }

        const existing = await prisma.application.findFirst({
            where: {
                taskId,
                applicantId: userId,
            },
        });

        if (existing) {
            throw httpError(409, "You have already applied to this task");
        }
        try {
            const application = await prisma.application.create({
            data: {
                taskId,
                applicantId: userId,
                message,
                status: APPLICATION_STATUSES.PENDING,
                },
            });

        // Notify the task owner after the application is created.
        // Notification failure must not invalidate a successful application.
            if (prisma.notification?.create) {
                try {
                    await prisma.notification.create({
                        data: {
                            userId: task.ownerId,
                            type: "new_application",
                            message: `Your task "${task.title}" received a new application.`,
                            relatedTaskId: task.id,
                        },
                    });
                } catch (notificationError) {
                    console.error(
                        "Failed to create new-application notification:",
                        notificationError
                    );
                }
            }

            return application;
    } catch (error) {
        // The database unique constraint is the final protection
        // against simultaneous duplicate requests.
        if (isDuplicateError(error)) {
            throw httpError(409, "You have already applied to this task");
        }

        throw error;
        }

    }

    // GET /api/tasks/:id/applications
    async function getTaskApplications(userId, taskId) {
        const task = await prisma.task.findUnique({
            where: { id: taskId },
        });

        if (!task) {
            throw httpError(404, "Task not found");
        }

        if (task.ownerId !== userId) {
            throw httpError(403, "Only the task owner can view applications");
        }

        const applications = await prisma.application.findMany({
            where: { taskId },
            orderBy: { appliedAt: "desc" },
        });

        if (applications.length === 0) {
            return [];
        }

        const applicantIds = [
            ...new Set(applications.map((application) => application.applicantId)),
        ];

        const applicants = await prisma.user.findMany({
            where: {
                id: { in: applicantIds },
            },
            select: {
                id: true,
                name: true,
                avgRating: true,
                totalReviews: true,
            },
        });

        const applicantsById = new Map(
            applicants.map((applicant) => [applicant.id, applicant])
        );

        return applications.map((application) => ({
            ...application,
            applicant: applicantsById.get(application.applicantId) || null,
        }));
    }

    // GET /api/applications/mine
    async function getMyApplications(userId) {
        const applications = await prisma.application.findMany({
            where: { applicantId: userId },
            orderBy: { appliedAt: "desc" },
        });

        if (applications.length === 0) {
            return [];
        }

        const taskIds = [
            ...new Set(applications.map((application) => application.taskId)),
        ];

        const tasks = await prisma.task.findMany({
            where: {
                id: { in: taskIds },
            },
            select: {
                id: true,
                ownerId: true,
                title: true,
                status: true,
                reward: true,
                deadline: true,
            },
        });

        const tasksById = new Map(tasks.map((task) => [task.id, task]));

        return applications.map((application) => ({
            ...application,
            task: tasksById.get(application.taskId) || null,
        }));
    }

    // PATCH /api/applications/:id/accept
    async function acceptApplication(userId, applicationId) {
        const result= await prisma.$transaction(async (tx) => {
            const application = await tx.application.findUnique({
                where: { id: applicationId },
            });

            if (!application) {
                throw httpError(404, "Application not found");
            }

            if (application.status !== APPLICATION_STATUSES.PENDING) {
                throw httpError(409, "This application is no longer pending");
            }

            const task = await tx.task.findUnique({
                where: { id: application.taskId },
            });

            if (!task) {
                throw httpError(404, "Task not found");
            }

            if (task.ownerId !== userId) {
                throw httpError(403, "Only the task owner can accept applications");
            }

            if (task.status !== TASK_STATUSES.OPEN) {
                throw httpError(409, "This task is no longer open");
            }

            // Conditional update prevents two competing acceptances from
            // assigning the same task successfully.
            const assignment = await tx.task.updateMany({
                where: {
                    id: task.id,
                    ownerId: userId,
                    status: TASK_STATUSES.OPEN,
                },
                data: {
                    status: TASK_STATUSES.ASSIGNED,
                    assignedTo: application.applicantId,
                },
            });

            if (assignment.count !== 1) {
                throw httpError(
                    409,
                    "This task has already been assigned or is no longer open"
                );
            }

            const accepted = await tx.application.update({
                where: { id: applicationId },
                data: { status: APPLICATION_STATUSES.ACCEPTED },
            });

            await tx.application.updateMany({
                where: {
                    taskId: application.taskId,
                    id: { not: applicationId },
                    status: APPLICATION_STATUSES.PENDING,
                },
                data: { status: APPLICATION_STATUSES.REJECTED },
            });
            return { accepted, task } ;
        });
        // Notify the selected applicant after the acceptance transaction succeeds.
            if (prisma.notification?.create) {
            try {
                await prisma.notification.create({
                    data: {
                        userId: result.accepted.applicantId,
                        type: "application_accepted",
                        message: `Your application for "${result.task.title}" has been accepted.`,
                        relatedTaskId: result.task.id,
                        },
                    });
            } catch (notificationError) {
                console.error(
                    "Failed to create application-accepted notification:",
                    notificationError
                );
            }
            }

            return result.accepted;
    }

    // PATCH /api/applications/:id/reject
    async function rejectApplication(userId, applicationId) {
        return prisma.$transaction(async (tx) => {
            const application = await tx.application.findUnique({
                where: { id: applicationId },
            });

            if (!application) {
                throw httpError(404, "Application not found");
            }

            const task = await tx.task.findUnique({
                where: { id: application.taskId },
            });

            if (!task) {
                throw httpError(404, "Task not found");
            }

            if (task.ownerId !== userId) {
                throw httpError(403, "Only the task owner can reject applications");
            }

            if (application.status !== APPLICATION_STATUSES.PENDING) {
                throw httpError(409, "Only pending applications can be rejected");
            }

            const result = await tx.application.updateMany({
                where: {
                    id: applicationId,
                    status: APPLICATION_STATUSES.PENDING,
                },
                data: { status: APPLICATION_STATUSES.REJECTED },
            });

            if (result.count !== 1) {
                throw httpError(409, "This application is no longer pending");
            }

            return tx.application.findUnique({
                where: { id: applicationId },
            });
        });
    }

    // PATCH /api/applications/:id/withdraw
    async function withdrawApplication(userId, applicationId) {
        const result = await prisma.application.updateMany({
            where: {
                id: applicationId,
                applicantId: userId,
                status: APPLICATION_STATUSES.PENDING,
            },
            data: { status: APPLICATION_STATUSES.WITHDRAWN },
        });

        if (result.count !== 1) {
            const application = await prisma.application.findUnique({
                where: { id: applicationId },
            });

            if (!application) {
                throw httpError(404, "Application not found");
            }

            if (application.applicantId !== userId) {
                throw httpError(403, "You can withdraw only your own application");
            }

            throw httpError(409, "Only pending applications can be withdrawn");
        }

        return prisma.application.findUnique({
            where: { id: applicationId },
        });
    }

    return {
        applyToTask,
        getTaskApplications,
        getMyApplications,
        acceptApplication,
        rejectApplication,
        withdrawApplication,
    };
}

module.exports = {
    createApplicationsService,
    APPLICATION_STATUSES,
    TASK_STATUSES,
};