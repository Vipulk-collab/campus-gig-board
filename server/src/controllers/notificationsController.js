
const {
  createNotificationsService,
} = require("../services/notificationsService");

function createNotificationsController({ prisma }) {
  const service = createNotificationsService(prisma);

  function getUserId(req) {
    const userId = req.user?.userId;

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      const error = new Error("Authentication required");
      error.statusCode = 401;
      throw error;
    }

    return userId;
  }

  function getPositiveId(value, label) {
    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
      const error = new Error(`Invalid ${label}`);
      error.statusCode = 400;
      throw error;
    }

    return id;
  }

  function sendError(res, error, operation) {
    const statusCode = error.statusCode || 500;

    if (statusCode === 500) {
      console.error(`Notifications API error (${operation}):`, error);
    }

    return res.status(statusCode).json({
      success: false,
      error:
        statusCode === 500
          ? "Internal server error"
          : error.message,
    });
  }

  async function getNotifications(req, res) {
    try {
      const userId = getUserId(req);
      const data = await service.getNotifications(userId);

      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      return sendError(res, error, "get notifications");
    }
  }

  async function markNotificationRead(req, res) {
    try {
      const userId = getUserId(req);
      const notificationId = getPositiveId(
        req.params.id,
        "notification ID"
      );

      const data = await service.markNotificationRead({
        notificationId,
        userId,
      });

      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      return sendError(res, error, "mark notification read");
    }
  }

  async function markAllNotificationsRead(req, res) {
    try {
      const userId = getUserId(req);
      const data = await service.markAllNotificationsRead(userId);

      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      return sendError(res, error, "mark all notifications read");
    }
  }

  return {
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  };
}

module.exports = {
  createNotificationsController,
};
