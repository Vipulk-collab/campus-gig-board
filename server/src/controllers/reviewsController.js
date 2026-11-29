
const {
  createReviewsService,
} = require("../services/reviewsService");

function createReviewsController({ prisma }) {
  const service = createReviewsService(prisma);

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
      console.error(`Reviews API error (${operation}):`, error);
    }

    return res.status(statusCode).json({
      success: false,
      error:
        statusCode === 500
          ? "Internal server error"
          : error.message,
    });
  }

  async function createReview(req, res) {
    try {
      const reviewerId = getUserId(req);
      const taskId = getPositiveId(req.params.id, "task ID");
      const { rating, comment } = req.body || {};

      const data = await service.createReview({
        taskId,
        reviewerId,
        rating,
        comment,
      });

      return res.status(201).json({
        success: true,
        data,
      });
    } catch (error) {
      return sendError(res, error, "create review");
    }
  }

  async function getUserReviews(req, res) {
    try {
      const userId = getPositiveId(req.params.id, "user ID");

      const data = await service.getUserReviews(userId);

      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      return sendError(res, error, "get user reviews");
    }
  }

  return {
    createReview,
    getUserReviews,
  };
}

module.exports = { createReviewsController };
