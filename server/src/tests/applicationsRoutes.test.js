
const test = require("node:test");
const assert = require("node:assert/strict");

const app = require("../app");

const tasks = new Map([
    [10, { id: 10, ownerId: 2, status: "open", assignedTo: null }],
    [11, { id: 11, ownerId: 2, status: "open", assignedTo: null }],
]);

const applications = new Map([
    [101, {
        id: 101,
        taskId: 10,
        applicantId: 4,
        message: "I can help too",
        status: "pending",
        appliedAt: new Date(),
    }],
    [200, {
        id: 200,
        taskId: 11,
        applicantId: 4,
        message: null,
        status: "pending",
        appliedAt: new Date(),
    }],
    [201, {
        id: 201,
        taskId: 11,
        applicantId: 1,
        message: null,
        status: "pending",
        appliedAt: new Date(),
    }],
]);

let nextApplicationId = 300;

function matchesApplication(application, where = {}) {
    if (where.id !== undefined) {
        if (typeof where.id === "object") {
            if (where.id.not === application.id) return false;
        } else if (application.id !== where.id) {
            return false;
        }
    }

    for (const key of ["taskId", "applicantId", "status"]) {
        if (where[key] !== undefined && application[key] !== where[key]) {
            return false;
        }
    }

    return true;
}

function createMockPrisma() {
    const prisma = {
        task: {
            findUnique: async ({ where }) => {
                return tasks.get(where.id) || null;
            },
            findMany: async ({ where = {} } = {}) => {
                return [...tasks.values()].filter((task) => {
                    if (where.id?.in && !where.id.in.includes(task.id)) {
                        return false;
        }

        return true;
    });
},
            updateMany: async ({ where, data }) => {
                const task = tasks.get(where.id);

                if (
                    !task ||
                    task.ownerId !== where.ownerId ||
                    task.status !== where.status
                ) {
                    return { count: 0 };
                }

                Object.assign(task, data);
                return { count: 1 };
            },
        },

        application: {
            findUnique: async ({ where }) => {
                return applications.get(where.id) || null;
            },

            findFirst: async ({ where }) => {
                return [...applications.values()].find((application) =>
                    matchesApplication(application, where)
                ) || null;
            },

            findMany: async ({ where = {} } = {}) => {
                return [...applications.values()]
                    .filter((application) =>
                        matchesApplication(application, where)
                    )
                    .sort((a, b) => b.appliedAt - a.appliedAt);
            },

            create: async ({ data }) => {
                const application = {
                    id: nextApplicationId++,
                    appliedAt: new Date(),
                    ...data,
                };

                applications.set(application.id, application);
                return application;
            },

            update: async ({ where, data }) => {
                const application = applications.get(where.id);

                if (!application) {
                    throw new Error("Application not found");
                }

                Object.assign(application, data);
                return application;
            },

            updateMany: async ({ where, data }) => {
                let count = 0;

                for (const application of applications.values()) {
                    if (matchesApplication(application, where)) {
                        Object.assign(application, data);
                        count++;
                    }
                }

                return { count };
            },
        },

        user: {
            findMany: async ({ where }) => {
                return (where.id.in || []).map((id) => ({
                    id,
                    name: `Test User ${id}`,
                    avgRating: 0,
                    totalReviews: 0,
                }));
            },
        },
    };

    prisma.$transaction = async (callback) => callback(prisma);

    return prisma;
}

const testAuth = (req, res, next) => {
    req.user = {
        userId: Number(req.headers["x-test-user-id"] || 1),
    };
    next();
};

test("Applications HTTP endpoints enforce the API contract", async () => {
    app.configureApplications({
        prisma: createMockPrisma(),
        authMiddleware: testAuth,
    });

    const server = app.listen(0);

    try {
        await new Promise((resolve, reject) => {
            server.once("listening", resolve);
            server.once("error", reject);
        });

        const baseUrl = `http://127.0.0.1:${server.address().port}`;

        async function request(path, userId, options = {}) {
            return fetch(`${baseUrl}${path}`, {
                ...options,
                headers: {
                    ...(options.body ? {
                        "Content-Type": "application/json",
                    } : {}),
                    "x-test-user-id": String(userId),
                    ...options.headers,
                },
            });
        }

        // Health endpoint.
        const health = await fetch(`${baseUrl}/api/health`);
        assert.equal(health.status, 200);

        // Apply to an open task.
        const apply = await request("/api/tasks/10/applications", 1, {
            method: "POST",
            body: JSON.stringify({ message: "I can help" }),
        });

        assert.equal(apply.status, 200);
        const applyBody = await apply.json();
        assert.equal(applyBody.success, true);
        assert.equal(applyBody.data.taskId, 10);
        assert.equal(applyBody.data.applicantId, 1);
        assert.equal(applyBody.data.status, "pending");

        const newApplicationId = applyBody.data.id;

        // Applicant views their applications.
        const mine = await request("/api/applications/mine", 1);
        assert.equal(mine.status, 200);
        const mineBody = await mine.json();
        assert.equal(mineBody.success, true);
        assert.ok(Array.isArray(mineBody.data));

        // Owner views applicants.
        const list = await request("/api/tasks/10/applications", 2);
        assert.equal(list.status, 200);
        const listBody = await list.json();
        assert.equal(listBody.success, true);
        assert.ok(Array.isArray(listBody.data));

        // A non-owner cannot view the applicant list.
        const forbidden = await request("/api/tasks/10/applications", 3);
        assert.equal(forbidden.status, 403);
        const forbiddenBody = await forbidden.json();
        assert.equal(forbiddenBody.success, false);
        assert.equal(typeof forbiddenBody.error, "string");

        // Owner accepts the newly created application.
        const accept = await request(
            `/api/applications/${newApplicationId}/accept`,
            2,
            { method: "PATCH" }
        );

        assert.equal(accept.status, 200);
        const acceptBody = await accept.json();
        assert.equal(acceptBody.success, true);
        assert.equal(acceptBody.data.status, "accepted");

        // The competing pending application is rejected.
        assert.equal(applications.get(101).status, "rejected");
        assert.equal(tasks.get(10).status, "assigned");
        assert.equal(tasks.get(10).assignedTo, 1);

        // Owner rejects another pending application.
        const reject = await request(
            "/api/applications/200/reject",
            2,
            { method: "PATCH" }
        );

        assert.equal(reject.status, 200);
        const rejectBody = await reject.json();
        assert.equal(rejectBody.success, true);
        assert.equal(rejectBody.data.status, "rejected");

        // Applicant withdraws their own pending application.
        const withdraw = await request(
            "/api/applications/201/withdraw",
            1,
            { method: "PATCH" }
        );

        assert.equal(withdraw.status, 200);
        const withdrawBody = await withdraw.json();
        assert.equal(withdrawBody.success, true);
        assert.equal(withdrawBody.data.status, "withdrawn");
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});
