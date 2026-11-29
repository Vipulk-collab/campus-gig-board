
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createReviewsController,
} = require("../controllers/reviewsController");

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
    },

    user: {
      findUnique: async ({ where }) =>
        state.users[where.id] || null,

      update: async ({ where, data }) => {
        Object.assign(state.users[where.id], data);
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
      findMany: async ({ where }) =>
        state.reviews.filter(
          (review) => review.revieweeId === where.revieweeId
        ),
    },

    $transaction: async (callback) => callback(tx),
  };

  return { prisma, state };
}

function mockResponse() {
  return {
    statusCode: 200,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("createReview returns 201 and the created review", async () => {
  const { prisma, state } = createMockPrisma();
  const controller = createReviewsController({ prisma });
  const res = mockResponse();

  await controller.createReview(
    {
      user: { userId: 1 },
      params: { id: "10" },
      body: { rating: 5, comment: "Great work" },
    },
    res
  );

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.revieweeId, 2);
  assert.equal(res.body.data.rating, 5);
  assert.equal(state.users[2].totalReviews, 1);
});

test("createReview returns 401 without a valid authenticated user", async () => {
  const { prisma } = createMockPrisma();
  const controller = createReviewsController({ prisma });
  const res = mockResponse();

  await controller.createReview(
    {
      user: { userId: "1" },
      params: { id: "10" },
      body: { rating: 5 },
    },
    res
  );

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error, "Authentication required");
});

test("createReview returns 400 for an invalid task ID", async () => {
  const { prisma } = createMockPrisma();
  const controller = createReviewsController({ prisma });
  const res = mockResponse();

  await controller.createReview(
    {
      user: { userId: 1 },
      params: { id: "abc" },
      body: { rating: 5 },
    },
    res
  );

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test("createReview returns service validation errors", async () => {
  const { prisma } = createMockPrisma();
  const controller = createReviewsController({ prisma });
  const res = mockResponse();

  await controller.createReview(
    {
      user: { userId: 1 },
      params: { id: "10" },
      body: { rating: 8 },
    },
    res
  );

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.error, /rating/i);
});

test("getUserReviews returns 200 and the user's reviews", async () => {
  const { prisma } = createMockPrisma();
  const controller = createReviewsController({ prisma });
  const res = mockResponse();

  await controller.getUserReviews(
    { params: { id: "2" } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.data, []);
});

test("getUserReviews returns 400 for an invalid user ID", async () => {
  const { prisma } = createMockPrisma();
  const controller = createReviewsController({ prisma });
  const res = mockResponse();

  await controller.getUserReviews(
    { params: { id: "0" } },
    res
  );

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});
