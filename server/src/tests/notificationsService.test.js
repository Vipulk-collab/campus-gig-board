const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createNotificationsService,
} = require("../services/notificationsService");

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

test("returns the user's notifications newest first", async () => {
  const prisma = createMockPrisma();
  let receivedQuery;

  prisma.notification.findMany = async (query) => {
    receivedQuery = query;
    return [{ id: 2 }, { id: 1 }];
  };

  const service = createNotificationsService(prisma);
  const result = await service.getNotifications(1);

  assert.deepEqual(result, [{ id: 2 }, { id: 1 }]);
  assert.deepEqual(receivedQuery, {
    where: { userId: 1 },
    orderBy: { createdAt: "desc" },
  });
});

test("rejects an invalid user ID when listing notifications", async () => {
  const service = createNotificationsService(createMockPrisma());

  await assert.rejects(
    service.getNotifications(0),
    { statusCode: 400 }
  );
});

test("marks an owned unread notification as read", async () => {
  const prisma = createMockPrisma();

  prisma.notification.findFirst = async (query) => {
    assert.deepEqual(query, {
      where: { id: 5, userId: 1 },
    });

    return {
      id: 5,
      userId: 1,
      isRead: false,
    };
  };

  prisma.notification.update = async (query) => ({
    id: query.where.id,
    isRead: query.data.isRead,
  });

  const service = createNotificationsService(prisma);

  assert.deepEqual(
    await service.markNotificationRead({
      notificationId: 5,
      userId: 1,
    }),
    { id: 5, isRead: true }
  );
});

test("does not update a notification belonging to another user", async () => {
  const prisma = createMockPrisma();
  let updateCalled = false;

  prisma.notification.findFirst = async () => null;

  prisma.notification.update = async () => {
    updateCalled = true;
  };

  const service = createNotificationsService(prisma);

  await assert.rejects(
    service.markNotificationRead({
      notificationId: 5,
      userId: 1,
    }),
    {
      statusCode: 404,
      message: "Notification not found",
    }
  );

  assert.equal(updateCalled, false);
});

test("does not update a notification that is already read", async () => {
  const prisma = createMockPrisma();
  let updateCalled = false;

  const existing = {
    id: 5,
    userId: 1,
    isRead: true,
  };

  prisma.notification.findFirst = async () => existing;

  prisma.notification.update = async () => {
    updateCalled = true;
  };

  const service = createNotificationsService(prisma);

  const result = await service.markNotificationRead({
    notificationId: 5,
    userId: 1,
  });

  assert.equal(result, existing);
  assert.equal(updateCalled, false);
});

test("marks all unread notifications as read for the user", async () => {
  const prisma = createMockPrisma();
  let receivedQuery;

  prisma.notification.updateMany = async (query) => {
    receivedQuery = query;
    return { count: 3 };
  };

  const service = createNotificationsService(prisma);

  assert.deepEqual(
    await service.markAllNotificationsRead(1),
    { updatedCount: 3 }
  );

  assert.deepEqual(receivedQuery, {
    where: { userId: 1, isRead: false },
    data: { isRead: true },
  });
});

test("creates a notification with the specified contract fields", async () => {
  const prisma = createMockPrisma();
  let receivedQuery;

  prisma.notification.create = async (query) => {
    receivedQuery = query;
    return { id: 10, ...query.data };
  };

  const service = createNotificationsService(prisma);

  const result = await service.createNotification({
    userId: 2,
    type: "new_application",
    message: "Someone applied to your task.",
    relatedTaskId: 7,
  });

  assert.deepEqual(receivedQuery, {
    data: {
      userId: 2,
      type: "new_application",
      message: "Someone applied to your task.",
      relatedTaskId: 7,
    },
  });

  assert.equal(result.id, 10);
});

test("rejects an unsupported notification type", async () => {
  const service = createNotificationsService(createMockPrisma());

  await assert.rejects(
    service.createNotification({
      userId: 1,
      type: "unknown_event",
      message: "Test",
    }),
    { statusCode: 400 }
  );
});

test("rejects an empty notification message", async () => {
  const service = createNotificationsService(createMockPrisma());

  await assert.rejects(
    service.createNotification({
      userId: 1,
      type: "new_review",
      message: "   ",
    }),
    { statusCode: 400 }
  );
});

test("rejects an invalid related task ID", async () => {
  const service = createNotificationsService(createMockPrisma());

  await assert.rejects(
    service.createNotification({
      userId: 1,
      type: "task_completed",
      message: "Your task was completed.",
      relatedTaskId: -1,
    }),
    { statusCode: 400 }
  );
});