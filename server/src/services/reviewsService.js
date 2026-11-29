
function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function createReviewsService(prisma) {
  async function createReview({ taskId, reviewerId, rating, comment } = {}) {
    if (!isPositiveInteger(taskId)) {
      throw httpError(400, "Task ID must be a positive integer");
    }

    if (!isPositiveInteger(reviewerId)) {
      throw httpError(400, "Reviewer ID must be a positive integer");
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw httpError(400, "Rating must be an integer between 1 and 5");
    }

    if (
      comment !== undefined &&
      comment !== null &&
      typeof comment !== "string"
    ) {
      throw httpError(400, "Comment must be a string");
    }

    const task = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      throw httpError(404, "Task not found");
    }

    if (task.status !== "completed") {
      throw httpError(400, "Reviews are allowed only after task completion");
    }

    let revieweeId;

    if (task.ownerId === reviewerId) {
      revieweeId = task.assignedTo;
    } else if (task.assignedTo === reviewerId) {
      revieweeId = task.ownerId;
    } else {
      throw httpError(403, "Only task participants can submit reviews");
    }

    if (!isPositiveInteger(revieweeId) || revieweeId === reviewerId) {
      throw httpError(
        400,
        "A review must be given to the other task participant"
      );
    }

    let review;

    try {
      review = await prisma.$transaction(async (tx) => {
        const existingReview = await tx.review.findFirst({
          where: { taskId, reviewerId },
        });

        if (existingReview) {
          throw httpError(409, "You have already reviewed this task");
        }

        const reviewee = await tx.user.findUnique({
          where: { id: revieweeId },
        });

        if (!reviewee) {
          throw httpError(404, "Review recipient not found");
        }

        const previousCount = reviewee.totalReviews;
        const previousAverage = Number(reviewee.avgRating);

        const newCount = previousCount + 1;
        const newAverage =
          (previousAverage * previousCount + rating) / newCount;

        const createdReview = await tx.review.create({
          data: {
            taskId,
            reviewerId,
            revieweeId,
            rating,
            comment: comment ?? null,
          },
        });

        await tx.user.update({
          where: { id: revieweeId },
          data: {
            avgRating: newAverage,
            totalReviews: newCount,
          },
        });

        return createdReview;
      });
    } catch (error) {
      if (error.statusCode) {
        throw error;
      }

      if (error.code === "P2002") {
        throw httpError(409, "You have already reviewed this task");
      }

      throw error;
    }

    // Create the notification only after the review transaction succeeds.
    if (prisma.notification?.create) {
      try {
        await prisma.notification.create({
          data: {
            userId: revieweeId,
            type: "new_review",
            message: `You received a new review for "${task.title}".`,
            relatedTaskId: task.id,
          },
        });
      } catch (notificationError) {
        console.error(
          "Failed to create new-review notification:",
          notificationError
        );
      }
    }

    return review;
  }

  async function getUserReviews(userId) {
    if (!isPositiveInteger(userId)) {
      throw httpError(400, "User ID must be a positive integer");
    }

    return prisma.review.findMany({
      where: { revieweeId: userId },
      orderBy: { createdAt: "desc" },
    });
  }

  return {
    createReview,
    getUserReviews,
  };
}

module.exports = {
  createReviewsService,
};
