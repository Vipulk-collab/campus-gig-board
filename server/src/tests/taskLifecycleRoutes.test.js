
const test = require("node:test");
const assert = require("node:assert/strict");

const app = require("../app");

function createMockPrisma() {
  const tasks = new Map([
    [10, {
      id: 10,
      ownerId: 2,
      assignedTo: 1,
      status: "assigned",
    }],
    [11, {
      id: 11,
      ownerId: 2,
      assignedTo: 1,
      status: "in_progress",
    }],
    [12, {
      id: 12,
      ownerId: 2,
      assignedTo: 1,
      status: "completed",
    }],
    [13, {
        id: 13,
        ownerId: 2,
        assignedTo: 1,
        status: "assigned",
    }],
    [14, {
        id: 14,
        ownerId: 2,
        assignedTo: 1,
        status: "in_progress",
    }],
  ]);

  return {
    task: {
      findUnique: async ({ where }) => {
        const task = tasks.get(where.id);
        return task ? { ...task } : null;
      },

      updateMany: async ({ where, data }) => {
        const task = tasks.get(where.id);

        if (!task || task.status !== where.status) {
          return { count: 0 };
        }

        if (
          where.assignedTo !== undefined &&
          task.assignedTo !== where.assignedTo
        ) {
          return { count: 0 };
        }

        if (
          where.ownerId !== undefined &&
          task.ownerId !== where.ownerId
        ) {
          return { count: 0 };
        }

        Object.assign(task, data);
        return { count: 1 };
      },
    },
  };
}

const testAuth = (req, res, next) => {
  req.user = {
    userId: Number(req.headers["x-test-user-id"] || 1),
  };
  next();
};

test("Task Lifecycle HTTP endpoint enforces the API contract", async () => {
  app.configureTaskLifecycle({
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

    async function request(taskId, userId, status) {
      return fetch(`${baseUrl}/api/tasks/${taskId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-test-user-id": String(userId),
        },
        body: JSON.stringify({ status }),
      });
    }

    // Assigned student starts the task.
    const start = await request(10, 1, "in_progress");

    assert.equal(start.status, 200);

    const startBody = await start.json();
    assert.equal(startBody.success, true);
    assert.equal(startBody.data.id, 10);
    assert.equal(startBody.data.status, "in_progress");

    // A different student cannot start an assigned task.
    const forbiddenStart = await request(13, 3, "in_progress");

    assert.equal(forbiddenStart.status, 403);

    const forbiddenBody = await forbiddenStart.json();
    assert.equal(forbiddenBody.success, false);
    assert.equal(typeof forbiddenBody.error, "string");

    // Task owner completes an in-progress task.
    const complete = await request(11, 2, "completed");

    assert.equal(complete.status, 200);

    const completeBody = await complete.json();
    assert.equal(completeBody.success, true);
    assert.equal(completeBody.data.status, "completed");

    // Assigned student cannot complete the task.
    const forbiddenComplete = await request(
      14,
      1,
      "completed"
    );

    assert.equal(forbiddenComplete.status, 403);

    // Cannot skip directly from assigned to completed.
    const invalidTransition = await request(
      13,
      1,
      "completed"
    );

    assert.equal(invalidTransition.status, 400);

    const invalidBody = await invalidTransition.json();
    assert.equal(invalidBody.success, false);

    // Unknown task returns 404.
    const missing = await request(999, 1, "in_progress");

    assert.equal(missing.status, 404);

    const missingBody = await missing.json();
    assert.equal(missingBody.success, false);

    // Invalid task ID returns 400.
    const invalidId = await request("abc", 1, "in_progress");

    assert.equal(invalidId.status, 400);

    // Unsupported status returns 400.
    const unsupported = await request(10, 1, "cancelled");

    assert.equal(unsupported.status, 400);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
