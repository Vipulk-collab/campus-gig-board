
const test = require("node:test");
const assert = require("node:assert/strict");

const app = require("../app");

test("Notifications HTTP endpoints enforce the API contract", async (t) => {
  const notifications = [
    {
      id: 1,
      userId: 1,
      type: "new_application",
      message: "Someone applied to your task",
      relatedTaskId: 10,
      isRead: false,
      createdAt: new Date("2026-10-14T10:00:00Z"),
    },
    {
      id: 2,
      userId: 1,
      type: "task_completed",
      message: "Your task has been completed",
      relatedTaskId: 10,
      isRead: true,
      createdAt: new Date("2026-10-14T11:00:00Z"),
    },
    {
      id: 3,
      userId: 2,
      type: "new_review",
      message: "You received a review",
      relatedTaskId: 10,
      isRead: false,
      createdAt: new Date("2026-10-14T12:00:00Z"),
    },
  ];

  const prisma = {
    notification: {
      findMany: async ({ where, orderBy }) => {
        let result = notifications.filter(
          (notification) => notification.userId === where.userId
        );

        if (orderBy?.createdAt === "desc") {
          result.sort(
            (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
          );
        }

        return result;
      },

      findFirst: async ({ where }) =>
        notifications.find(
          (notification) =>
            notification.id === where.id &&
            notification.userId === where.userId
        ) || null,

      update: async ({ where, data }) => {
        const notification = notifications.find(
          (item) => item.id === where.id
        );

        if (!notification) {
          throw new Error("Notification not found");
        }

        Object.assign(notification, data);
        return notification;
      },

      updateMany: async ({ where, data }) => {
        let count = 0;

        for (const notification of notifications) {
          if (
            notification.userId === where.userId &&
            notification.isRead === where.isRead
          ) {
            Object.assign(notification, data);
            count++;
          }
        }

        return { count };
      },

      create: async ({ data }) => {
        const notification = {
          id: Math.max(0, ...notifications.map((item) => item.id)) + 1,
          ...data,
          isRead: false,
          createdAt: new Date(),
        };

        notifications.push(notification);
        return notification;
      },
    },
  };

  const authMiddleware = (req, res, next) => {
    const userId = Number(req.headers["x-test-user-id"] || 1);
    req.user = { userId };
    next();
  };

  app.configureNotifications({ prisma, authMiddleware });

  const server = app.listen(0);

  t.after(() => {
    server.close();
  });

  await new Promise((resolve) => server.once("listening", resolve));

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}/api`;

  async function markRead(notificationId, userId = 1) {
    return fetch(`${baseUrl}/notifications/${notificationId}/read`, {
      method: "PATCH",
      headers: {
        "x-test-user-id": String(userId),
      },
    });
  }

  await t.test("returns the current user's notifications newest first", async () => {
    const response = await fetch(`${baseUrl}/notifications`, {
      headers: { "x-test-user-id": "1" },
    });

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.success, true);
    assert.ok(Array.isArray(body.data));
    assert.equal(body.data.length, 2);
    assert.equal(body.data[0].id, 2);
    assert.equal(body.data[1].id, 1);
    assert.ok(body.data.every((item) => item.userId === 1));
  });

  await t.test("marks an owned notification as read", async () => {
    const response = await markRead(1);

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.success, true);
    assert.equal(body.data.isRead, true);
  });

  await t.test("does not allow a user to mark another user's notification as read", async () => {
    const response = await markRead(3, 1);

    assert.equal(response.status, 404);

    const body = await response.json();
    assert.equal(body.success, false);
    assert.equal(notifications.find((item) => item.id === 3).isRead, false);
  });

  await t.test("rejects an invalid notification ID", async () => {
    const response = await markRead("abc");

    assert.equal(response.status, 400);
  });

  await t.test("marks only the current user's unread notifications as read", async () => {
    const response = await fetch(`${baseUrl}/notifications/read-all`, {
      method: "PATCH",
      headers: { "x-test-user-id": "1" },
    });

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.success, true);
    assert.equal(body.data.updatedCount, 0);

    assert.ok(
      notifications
        .filter((item) => item.userId === 1)
        .every((item) => item.isRead)
    );

    assert.equal(notifications.find((item) => item.id === 3).isRead, false);
  });
});
