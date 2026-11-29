
const {
  createTrustSafetyService,
} = require("../services/trustSafetyService");

function createTrustSafetyController({ prisma }) {
  const service = createTrustSafetyService({ prisma });

  function getUserId(req) {
    const userId = req.user?.userId;

    if (!Number.isSafeInteger(userId) || userId <= 0) {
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

  async function flagTask(req, res) {
    try {
      const userId = getUserId(req);
      const taskId = getTaskId(req.params.id);

      const data = await service.flagTask({
        taskId,
        userId,
      });

      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;

      if (statusCode === 500) {
        console.error("Trust & Safety API error:", error);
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

  return { flagTask };
}

module.exports = { createTrustSafetyController };
