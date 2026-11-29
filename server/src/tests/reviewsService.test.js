
const test = require("node:test");
const assert = require("node:assert/strict");

const { createReviewsService } = require("../services/reviewsService");

function createMockPrisma() {
  const state = {
    task: {
      id: 10,
      ownerId: 1,
      assignedTo: 2,
      status: "completed",
    },
    users: {
      1: { id: 1, avgRating: 4, totalReviews: 2 },
      2: { id: 2, avgRating: 0, totalReviews: 0 },
    },
    reviews: [],
    nextReviewId: 1,
  };

  const tx = {
    review: {
      findFirst: async ({ where }) =>
        state.reviews.find(
          (review) =>
            review.taskId === where.taskId &&
            review.reviewerId === where.reviewerId
        ) || null,

      create: async ({ data }) => {
        const review = {
          id: state.nextReviewId++,
          ...data,
          createdAt: new Date(),
        };

        state.reviews.push(review);
        return review;
      },

      findMany: async ({ where }) =>
        state.reviews.filter(
          (review) => review.revieweeId === where.revieweeId
        ),
    },

    user: {
      findUnique: async ({ where }) =>
        state.users[where.id] || null,

      update: async ({ where, data }) => {
        state.users[where.id] = {
          ...state.users[where.id],
          ...data,
        };

        return state.users[where.id];
      },
    },
  };

  const prisma = {
    task: {
      findUnique: async ({ where }) =>
        where.id === state.task.id ? state.task : null,
    },

    review: {
      findMany: async ({ where, orderBy }) => {
        let reviews = state.reviews.filter(
          (review) => review.revieweeId === where.revieweeId
        );

        if (orderBy?.createdAt === "desc") {
          reviews = [...reviews].sort(
            (a, b) => b.createdAt - a.createdAt
          );
        }

        return reviews;
      },
    },

    $transaction: async (callback) => callback(tx),
  };

  return { prisma, state };
}

test("creates a review and updates the reviewee's rating", async () => {
  const { prisma, state } = createMockPrisma();
  const service = createReviewsService(prisma);

  const review = await service.createReview({
    taskId: 10,
    reviewerId: 1,
    rating: 5,
    comment: "Great work",
  });

  assert.equal(review.taskId, 10);
  assert.equal(review.reviewerId, 1);
  assert.equal(review.revieweeId, 2);
  assert.equal(review.rating, 5);
  assert.equal(state.users[2].avgRating, 5);
  assert.equal(state.users[2].totalReviews, 1);
});

test("allows the assigned student to review the task owner", async () => {
  const { prisma, state } = createMockPrisma();
  const service = createReviewsService(prisma);

  const review = await service.createReview({
    taskId: 10,
    reviewerId: 2,
    rating: 3,
  });

  assert.equal(review.revieweeId, 1);
  assert.equal(state.users[1].avgRating, 11 / 3);
  assert.equal(state.users[1].totalReviews, 3);
});

test("rejects reviews for tasks that are not completed", async () => {
  const { prisma, state } = createMockPrisma();
  state.task.status = "in_progress";

  const service = createReviewsService(prisma);

  await assert.rejects(
    service.createReview({
      taskId: 10,
      reviewerId: 1,
      rating: 5,
    }),
    { statusCode: 400 }
  );

  assert.equal(state.reviews.length, 0);
});

test("rejects users who are not participants in the task", async () => {
  const { prisma } = createMockPrisma();
  const service = createReviewsService(prisma);

  await assert.rejects(
    service.createReview({
      taskId: 10,
      reviewerId: 99,
      rating: 5,
    }),
    { statusCode: 403 }
  );
});

test("rejects a reviewer who attempts to review themselves", async () => {
  const { prisma, state } = createMockPrisma();
  state.task.assignedTo = null;

  const service = createReviewsService(prisma);

  await assert.rejects(
    service.createReview({
      taskId: 10,
      reviewerId: 1,
      rating: 5,
    }),
    { statusCode: 400 }
  );
});

test("rejects ratings outside the range 1 through 5", async () => {
  const { prisma } = createMockPrisma();
  const service = createReviewsService(prisma);

  for (const rating of [0, 6, -1, 2.5, "5", null]) {
    await assert.rejects(
      service.createReview({
        taskId: 10,
        reviewerId: 1,
        rating,
      }),
      { statusCode: 400 }
    );
  }
});

test("rejects duplicate reviews for the same task and reviewer", async () => {
  const { prisma } = createMockPrisma();
  const service = createReviewsService(prisma);

  await service.createReview({
    taskId: 10,
    reviewerId: 1,
    rating: 4,
  });

  await assert.rejects(
    service.createReview({
      taskId: 10,
      reviewerId: 1,
      rating: 5,
    }),
    { statusCode: 409 }
  );
});

test("rejects a review when the task does not exist", async () => {
  const { prisma } = createMockPrisma();
  const service = createReviewsService(prisma);

  await assert.rejects(
    service.createReview({
      taskId: 999,
      reviewerId: 1,
      rating: 5,
    }),
    { statusCode: 404 }
  );
});

test("rejects invalid task and reviewer IDs", async () => {
  const { prisma } = createMockPrisma();
  const service = createReviewsService(prisma);

  for (const input of [
    { taskId: 0, reviewerId: 1, rating: 5 },
    { taskId: 10, reviewerId: 0, rating: 5 },
    { taskId: "10", reviewerId: 1, rating: 5 },
  ]) {
    await assert.rejects(
      service.createReview(input),
      { statusCode: 400 }
    );
  }
});

test("returns reviews received by a user", async () => {
  const { prisma } = createMockPrisma();
  const service = createReviewsService(prisma);

  await service.createReview({
    taskId: 10,
    reviewerId: 2,
    rating: 4,
    comment: "Good experience",
  });

  const reviews = await service.getUserReviews(1);

  assert.equal(reviews.length, 1);
  assert.equal(reviews[0].revieweeId, 1);
  assert.equal(reviews[0].rating, 4);
});

test("returns an empty array when a user has no reviews", async () => {
  const { prisma } = createMockPrisma();
  const service = createReviewsService(prisma);

  const reviews = await service.getUserReviews(2);

  assert.deepEqual(reviews, []);
});

test("rejects invalid user IDs when fetching reviews", async () => {
  const { prisma } = createMockPrisma();
  const service = createReviewsService(prisma);

  await assert.rejects(
    service.getUserReviews(0),
    { statusCode: 400 }
  );
});
