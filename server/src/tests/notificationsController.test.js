
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createNotificationsController,
} = require("../controllers/notificationsController");

function createMockPrisma() {
  return {
    notification: {
      findMany: async () => [],
      findFirst: async () => null,
      update: async () => null,
      updateMany: async () => ({ count: 0 }),
      create: async () => null,
    },
  };
}

function createResponse() {
  return {
    statusCode: 200,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("returns notifications for the authenticated user", async () => {
  const prisma = createMockPrisma();

  prisma.notification.findMany = async (query) => {
    assert.deepEqual(query, {
      where: { userId: 1 },
      orderBy: { createdAt: "desc" },
    });

    return [{ id: 3, userId: 1, isRead: false }];
  };

  const controller = createNotificationsController({ prisma });
  const res = createResponse();

  await controller.getNotifications(
    { user: { userId: 1 } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {
    success: true,
    data: [{ id: 3, userId: 1, isRead: false }],
  });
});

test("rejects unauthenticated notification requests", async () => {
  const controller = createNotificationsController({
    prisma: createMockPrisma(),
  });
  const res = createResponse();

  await controller.getNotifications({}, res);

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, {
    success: false,
    error: "Authentication required",
  });
});

test("rejects an invalid notification ID", async () => {
  const controller = createNotificationsController({
    prisma: createMockPrisma(),
  });
  const res = createResponse();

  await controller.markNotificationRead(
    {
      user: { userId: 1 },
      params: { id: "abc" },
    },
    res
  );

  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, {
    success: false,
    error: "Invalid notification ID",
  });
});

test("marks one notification as read", async () => {
  const prisma = createMockPrisma();

  prisma.notification.findFirst = async ({ where }) => ({
    id: where.id,
    userId: where.userId,
    isRead: false,
  });

  prisma.notification.update = async ({ where, data }) => ({
    id: where.id,
    userId: 1,
    isRead: data.isRead,
  });

  const controller = createNotificationsController({ prisma });
  const res = createResponse();

  await controller.markNotificationRead(
    {
      user: { userId: 1 },
      params: { id: "5" },
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {
    success: true,
    data: { id: 5, userId: 1, isRead: true },
  });
});

test("marks all unread notifications as read", async () => {
  const prisma = createMockPrisma();

  prisma.notification.updateMany = async (query) => {
    assert.deepEqual(query, {
      where: { userId: 2, isRead: false },
      data: { isRead: true },
    });

    return { count: 4 };
  };

  const controller = createNotificationsController({ prisma });
  const res = createResponse();

  await controller.markAllNotificationsRead(
    { user: { userId: 2 } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {
    success: true,
    data: { updatedCount: 4 },
  });
});

test("returns 404 when the notification does not belong to the user", async () => {
  const prisma = createMockPrisma();
  const controller = createNotificationsController({ prisma });
  const res = createResponse();

  await controller.markNotificationRead(
    {
      user: { userId: 2 },
      params: { id: "5" },
    },
    res
  );

  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, {
    success: false,
    error: "Notification not found",
  });
});
