
const test = require("node:test");
const assert = require("node:assert/strict");

const app = require("../app");

test("Trust & Safety HTTP endpoint enforces the API contract", async (t) => {
  const tasks = [
    { id: 1, flagged: false },
    { id: 2, flagged: true },
  ];

  const prisma = {
    task: {
      findUnique: async ({ where }) =>
        tasks.find((task) => task.id === where.id) || null,

      update: async ({ where, data }) => {
        const task = tasks.find((item) => item.id === where.id);

        if (!task) {
          throw new Error("Task not found");
        }

        Object.assign(task, data);
        return {
          id: task.id,
          flagged: task.flagged,
        };
      },
    },
  };

  const authMiddleware = (req, res, next) => {
    const userId = Number(req.headers["x-test-user-id"] || 1);
    req.user = { userId };
    next();
  };

  app.configureTrustSafety({ prisma, authMiddleware });

  const server = app.listen(0);

  t.after(() => {
    server.close();
  });

  await new Promise((resolve) => server.once("listening", resolve));

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}/api`;

  async function flagTask(taskId, userId = 1) {
    return fetch(`${baseUrl}/tasks/${taskId}/flag`, {
      method: "POST",
      headers: {
        "x-test-user-id": String(userId),
      },
    });
  }

  await t.test("flags an existing task successfully", async () => {
    const response = await flagTask(1);

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.success, true);
    assert.deepEqual(body.data, {
      id: 1,
      flagged: true,
    });

    assert.equal(tasks.find((task) => task.id === 1).flagged, true);
  });

  await t.test("returns 404 when the task does not exist", async () => {
    const response = await flagTask(99);

    assert.equal(response.status, 404);

    const body = await response.json();

    assert.equal(body.success, false);
    assert.equal(body.error, "Task not found");
  });

  await t.test("rejects an invalid task ID", async () => {
    const response = await flagTask("abc");

    assert.equal(response.status, 400);

    const body = await response.json();

    assert.equal(body.success, false);
    assert.equal(body.error, "Invalid task ID");
  });

  await t.test("rejects an invalid authenticated user ID", async () => {
    const response = await flagTask(1, 0);

    assert.equal(response.status, 401);

    const body = await response.json();

    assert.equal(body.success, false);
    assert.equal(body.error, "Authentication required");
  });

  await t.test("handles an already flagged task successfully", async () => {
    const response = await flagTask(2);

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.success, true);
    assert.deepEqual(body.data, {
      id: 2,
      flagged: true,
    });
  });
});
