
const express = require("express");
const {
  createTrustSafetyController,
} = require("../controllers/trustSafetyController");

function createTrustSafetyRouter({ prisma, authMiddleware }) {
  if (!authMiddleware) {
    throw new Error("An authentication middleware is required");
  }

  const router = express.Router();
  const controller = createTrustSafetyController({ prisma });

  router.post(
    "/tasks/:id/flag",
    authMiddleware,
    controller.flagTask
  );

  return router;
}

module.exports = { createTrustSafetyRouter };
