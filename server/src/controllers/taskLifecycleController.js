
const {
  createTaskLifecycleService,
} = require("../services/taskLifecycleService");

function createTaskLifecycleController({ prisma }) {
  const service = createTaskLifecycleService({ prisma });

  function getUserId(req) {
    const userId = req.user?.userId;

    if (!Number.isInteger(userId) || userId <= 0) {
      const error = new Error("Authentication required");
      error.statusCode = 401;
      throw error;
    }

    return userId;
  }

  function getTaskId(value) {
    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
      const error = new Error("Invalid task ID");
      error.statusCode = 400;
      throw error;
    }

    return id;
  }

  async function updateTaskStatus(req, res) {
    try {
      const userId = getUserId(req);
      const taskId = getTaskId(req.params.id);
      const { status } = req.body || {};

      const data = await service.updateTaskStatus({
        taskId,
        userId,
        status,
      });

      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;

      if (statusCode === 500) {
        console.error("Task Lifecycle API error:", error);
      }

      return res.status(statusCode).json({
        success: false,
        error:
          statusCode === 500
            ? "Internal server error"
            : error.message,
      });
    }
  }

  return { updateTaskStatus };
}

module.exports = { createTaskLifecycleController };
