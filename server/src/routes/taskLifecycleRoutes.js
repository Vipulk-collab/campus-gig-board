
const express = require("express");
const {
  createTaskLifecycleController,
} = require("../controllers/taskLifecycleController");

function createTaskLifecycleRouter({ prisma, authMiddleware }) {
  if (!authMiddleware) {
    throw new Error("An authentication middleware is required");
  }

  const router = express.Router();

  const controller = createTaskLifecycleController({ prisma });

  router.patch(
    "/tasks/:id/status",
    authMiddleware,
    controller.updateTaskStatus
  );

  return router;
}

module.exports = { createTaskLifecycleRouter };
