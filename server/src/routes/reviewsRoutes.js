
const express = require("express");

const {
  createReviewsController,
} = require("../controllers/reviewsController");

function createReviewsRouter({ prisma, authMiddleware }) {
  if (!authMiddleware) {
    throw new Error("An authentication middleware is required");
  }

  const router = express.Router();
  const controller = createReviewsController({ prisma });

  // Authenticated: task owner or assigned student reviews
  // the other participant after task completion.
  router.post(
    "/tasks/:id/reviews",
    authMiddleware,
    controller.createReview
  );

  // Public: retrieve reviews received by a user.
  router.get(
    "/users/:id/reviews",
    controller.getUserReviews
  );

  return router;
}

module.exports = { createReviewsRouter };
