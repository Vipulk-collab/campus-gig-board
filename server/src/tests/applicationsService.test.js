
const test = require("node:test");
const assert = require("node:assert/strict");

const {
    createApplicationsService,
} = require("../services/applicationsService");

function makePrisma(overrides = {}) {
    return {
        task: {
            findUnique: async () => ({
                id: 10,
                ownerId: 2,
                title: "Deliver groceries",
                status: "open",
            }),
            ...overrides.task,
        },

        application: {
            findFirst: async () => null,
            create: async ({ data }) => ({
                id: 100,
                ...data,
            }),
            updateMany: async () => ({ count: 1 }),
            findUnique: async () => ({
                id: 100,
                taskId: 10,
                applicantId: 1,
                status: "withdrawn",
            }),
            ...overrides.application,
        },

        user: {
            findMany: async () => [],
            ...overrides.user,
        },

        notification: {
            create: async ({ data }) => ({
                id: 500,
                ...data,
            }),
            ...overrides.notification,
        },

        $transaction: async (callback) => callback({
            task: {
                findUnique: async () => ({
                    id: 10,
                    ownerId: 2,
                    title: "Deliver groceries",
                    status: "open",
                }),
                updateMany: async () => ({ count: 1 }),
                ...overrides.transaction?.task,
            },

            application: {
                findUnique: async () => ({
                    id: 100,
                    taskId: 10,
                    applicantId: 1,
                    status: "pending",
                }),
                update: async ({ data }) => ({
                    id: 100,
                    ...data,
                }),
                updateMany: async () => ({ count: 1 }),
                ...overrides.transaction?.application,
            },
        }),
    };
}

test("applicant can apply to an open task and notify the owner", async () => {
    let notificationData;

    const prisma = makePrisma({
        notification: {
            create: async ({ data }) => {
                notificationData = data;
                return { id: 500, ...data };
            },
        },
    });

    const service = createApplicationsService(prisma);
    const result = await service.applyToTask(1, 10, "I can help");

    assert.equal(result.taskId, 10);
    assert.equal(result.applicantId, 1);
    assert.equal(result.message, "I can help");
    assert.equal(result.status, "pending");

    assert.ok(notificationData, "Expected a notification to be created");
    assert.equal(notificationData.userId, 2);
    assert.equal(notificationData.type, "new_application");
    assert.equal(notificationData.relatedTaskId, 10);
    assert.match(notificationData.message, /Deliver groceries/);
});

test("applicant cannot apply to their own task", async () => {
    const prisma = makePrisma({
        task: {
            findUnique: async () => ({
                id: 10,
                ownerId: 1,
                status: "open",
            }),
        },
    });

    const service = createApplicationsService(prisma);

    await assert.rejects(
        service.applyToTask(1, 10),
        { statusCode: 403 }
    );
});

test("duplicate applications return a conflict", async () => {
    const prisma = makePrisma({
        application: {
            findFirst: async () => ({
                id: 99,
                taskId: 10,
                applicantId: 1,
                status: "pending",
            }),
        },
    });

    const service = createApplicationsService(prisma);

    await assert.rejects(
        service.applyToTask(1, 10),
        { statusCode: 409 }
    );
});

test("applicant can withdraw a pending application", async () => {
    const prisma = makePrisma();
    const service = createApplicationsService(prisma);

    const result = await service.withdrawApplication(1, 100);

    assert.equal(result.status, "withdrawn");
});

test("applicant cannot apply to a task that is not open", async () => {
    const prisma = makePrisma({
        task: {
            findUnique: async () => ({
                id: 10,
                ownerId: 2,
                status: "assigned",
            }),
        },
    });

    const service = createApplicationsService(prisma);

    await assert.rejects(
        service.applyToTask(1, 10),
        { statusCode: 409 }
    );
});

test("accepting an application assigns the task and rejects competitors", async () => {
    let assignmentUpdate;
    let acceptedUpdate;
    let rejectedUpdate;
    let notificationData;

    const prisma = makePrisma({
        notification: {
            create: async ({ data }) => {
                notificationData = data;
                return { id: 500, ...data };
            },
        },

        transaction: {
            task: {
                updateMany: async (args) => {
                    assignmentUpdate = args;
                    return { count: 1 };
                },
            },
            application: {
                update: async (args) => {
                    acceptedUpdate = args;
                    return {
                        id: 100,
                        taskId: 10,
                        applicantId: 1,
                        status: "accepted",
                    };
                },
                updateMany: async (args) => {
                    rejectedUpdate = args;
                    return { count: 2 };
                },
            },
        },
    });

    const service = createApplicationsService(prisma);
    const result = await service.acceptApplication(2, 100);

    assert.equal(assignmentUpdate.data.status, "assigned");
    assert.equal(assignmentUpdate.data.assignedTo, 1);
    assert.equal(acceptedUpdate.data.status, "accepted");
    assert.equal(rejectedUpdate.where.status, "pending");
    assert.equal(rejectedUpdate.where.taskId, 10);
    assert.equal(rejectedUpdate.where.id.not, 100);
    assert.equal(rejectedUpdate.data.status, "rejected");
    assert.equal(result.status, "accepted");

    assert.ok(notificationData, "Expected an acceptance notification");
    assert.equal(notificationData.userId, 1);
    assert.equal(notificationData.type, "application_accepted");
    assert.equal(notificationData.relatedTaskId, 10);
    assert.match(notificationData.message, /Deliver groceries/);
});

test("accepting an application fails if the task is already assigned", async () => {
    let applicationWasUpdated = false;

    const prisma = makePrisma({
        transaction: {
            task: {
                updateMany: async () => ({ count: 0 }),
            },
            application: {
                update: async () => {
                    applicationWasUpdated = true;
                    return { id: 100, status: "accepted" };
                },
            },
        },
    });

    const service = createApplicationsService(prisma);

    await assert.rejects(
        service.acceptApplication(2, 100),
        { statusCode: 409 }
    );

    assert.equal(applicationWasUpdated, false);
});

test("only the task owner can reject an application", async () => {
    const prisma = makePrisma();
    const service = createApplicationsService(prisma);

    await assert.rejects(
        service.rejectApplication(1, 100),
        { statusCode: 403 }
    );
});

test("applicant cannot withdraw another user's application", async () => {
    const prisma = makePrisma({
        application: {
            updateMany: async () => ({ count: 0 }),
            findUnique: async () => ({
                id: 100,
                taskId: 10,
                applicantId: 1,
                status: "pending",
            }),
        },
    });

    const service = createApplicationsService(prisma);

    await assert.rejects(
        service.withdrawApplication(2, 100),
        { statusCode: 403 }
    );
});

test("accepted applications cannot be withdrawn", async () => {
    const prisma = makePrisma({
        application: {
            updateMany: async () => ({ count: 0 }),
            findUnique: async () => ({
                id: 100,
                taskId: 10,
                applicantId: 1,
                status: "accepted",
            }),
        },
    });

    const service = createApplicationsService(prisma);

    await assert.rejects(
        service.withdrawApplication(1, 100),
        { statusCode: 409 }
    );
});
