
const express = require("express");

const {
  createNotificationsController,
} = require("../controllers/notificationsController");

function createNotificationsRouter({ prisma, authMiddleware }) {
  if (!authMiddleware) {
    throw new Error("An authentication middleware is required");
  }

  const router = express.Router();
  const controller = createNotificationsController({ prisma });

  router.get(
    "/notifications",
    authMiddleware,
    controller.getNotifications
  );

  router.patch(
    "/notifications/:id/read",
    authMiddleware,
    controller.markNotificationRead
  );

  // Register the static route before the parameterized read route
  // to keep the endpoint definitions clear.
  router.patch(
    "/notifications/read-all",
    authMiddleware,
    controller.markAllNotificationsRead
  );

  return router;
}

module.exports = { createNotificationsRouter };
