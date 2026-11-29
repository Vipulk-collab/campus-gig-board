function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isPositiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

const NOTIFICATION_TYPES = [
  "new_application",
  "application_accepted",
  "task_completed",
  "new_review",
];

function createNotificationsService(prisma) {
  async function getNotifications(userId) {
    if (!isPositiveInteger(userId)) {
      throw httpError(400, "User ID must be a positive integer");
    }

    return prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  }

  async function markNotificationRead({ notificationId, userId } = {}) {
    if (!isPositiveInteger(notificationId)) {
      throw httpError(400, "Notification ID must be a positive integer");
    }

    if (!isPositiveInteger(userId)) {
      throw httpError(400, "User ID must be a positive integer");
    }

    const notification = await prisma.notification.findFirst({
      where: {
        id: notificationId,
        userId,
      },
    });

    if (!notification) {
      throw httpError(404, "Notification not found");
    }

    if (notification.isRead) {
      return notification;
    }

    return prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  }

  async function markAllNotificationsRead(userId) {
    if (!isPositiveInteger(userId)) {
      throw httpError(400, "User ID must be a positive integer");
    }

    const result = await prisma.notification.updateMany({
      where: {
        userId,
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });

    return {
      updatedCount: result.count,
    };
  }

  async function createNotification({
    userId,
    type,
    message,
    relatedTaskId = null,
  } = {}) {
    if (!isPositiveInteger(userId)) {
      throw httpError(400, "User ID must be a positive integer");
    }

    if (!NOTIFICATION_TYPES.includes(type)) {
      throw httpError(400, "Invalid notification type");
    }

    if (typeof message !== "string" || message.trim().length === 0) {
      throw httpError(400, "Notification message is required");
    }

    if (
      relatedTaskId !== null &&
      !isPositiveInteger(relatedTaskId)
    ) {
      throw httpError(
        400,
        "Related task ID must be a positive integer or null"
      );
    }

    return prisma.notification.create({
      data: {
        userId,
        type,
        message: message.trim(),
        relatedTaskId,
      },
    });
  }

  return {
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    createNotification,
  };
}

module.exports = {
  createNotificationsService,
  NOTIFICATION_TYPES,
};