
const test = require("node:test");
const assert = require("node:assert/strict");

const app = require("../app");

test("Reviews HTTP endpoints enforce the API contract", async (t) => {
  const users = new Map([
    [1, { id: 1, avgRating: 0, totalReviews: 0 }],
    [2, { id: 2, avgRating: 4, totalReviews: 1 }],
  ]);

  const reviews = [];

  const tasks = new Map([
    [
      10,
      {
        id: 10,
        ownerId: 1,
        assignedTo: 2,
        status: "completed",
      },
    ],
    [
      11,
      {
        id: 11,
        ownerId: 1,
        assignedTo: 2,
        status: "in_progress",
      },
    ],
  ]);

  let nextReviewId = 1;

  const prisma = {
    task: {
      findUnique: async ({ where }) => tasks.get(where.id) || null,
    },

    review: {
      findMany: async ({ where }) =>
        reviews
          .filter((review) => review.revieweeId === where.revieweeId)
          .sort(
            (a, b) =>
              new Date(b.createdAt) - new Date(a.createdAt)
          ),

      findFirst: async ({ where }) =>
        reviews.find(
          (review) =>
            review.taskId === where.taskId &&
            review.reviewerId === where.reviewerId
        ) || null,
    },

    user: {
      findUnique: async ({ where }) => users.get(where.id) || null,

      update: async ({ where, data }) => {
        const user = users.get(where.id);

        if (!user) {
          throw new Error("User not found");
        }

        Object.assign(user, data);
        return user;
      },
    },

    $transaction: async (callback) => callback(prisma),

    // Used by review.create inside the transaction.
    // Kept on the mock Prisma object for this HTTP test.
  };

  prisma.review.create = async ({ data }) => {
    const review = {
      id: nextReviewId++,
      ...data,
      createdAt: new Date(),
    };

    reviews.push(review);
    return review;
  };

  const authMiddleware = (req, res, next) => {
    const userId = Number(req.headers["x-test-user-id"] || 1);
    req.user = { userId };
    next();
  };

  app.configureReviews({ prisma, authMiddleware });

  const server = app.listen(0);

  t.after(() => {
    server.close();
  });

  await new Promise((resolve) => server.once("listening", resolve));

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}/api`;

  async function postReview(taskId, userId, body) {
    return fetch(`${baseUrl}/tasks/${taskId}/reviews`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-test-user-id": String(userId),
      },
      body: JSON.stringify(body),
    });
  }

  await t.test("creates a review and returns 201", async () => {
    const response = await postReview(10, 1, {
      rating: 5,
      comment: "Excellent work",
    });

    assert.equal(response.status, 201);

    const body = await response.json();

    assert.equal(body.success, true);
    assert.equal(body.data.taskId, 10);
    assert.equal(body.data.reviewerId, 1);
    assert.equal(body.data.revieweeId, 2);
    assert.equal(body.data.rating, 5);
    assert.equal(users.get(2).totalReviews, 2);
    assert.equal(users.get(2).avgRating, 4.5);
  });

  await t.test("rejects a duplicate review with 409", async () => {
    const response = await postReview(10, 1, {
      rating: 4,
      comment: "Duplicate",
    });

    assert.equal(response.status, 409);

    const body = await response.json();
    assert.equal(body.success, false);
  });

  await t.test("rejects a nonparticipant with 403", async () => {
    const response = await postReview(10, 3, {
      rating: 4,
      comment: "Not a participant",
    });

    assert.equal(response.status, 403);
  });

  await t.test("rejects an invalid rating with 400", async () => {
    const response = await postReview(10, 1, {
      rating: 6,
      comment: "Invalid rating",
    });

    assert.equal(response.status, 400);
  });

  await t.test("rejects reviews for incomplete tasks with 400", async () => {
    const response = await postReview(11, 1, {
      rating: 5,
      comment: "Task not completed",
    });

    assert.equal(response.status, 400);
  });

  await t.test("returns a user's reviews through the public endpoint", async () => {
    const response = await fetch(`${baseUrl}/users/2/reviews`);

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.success, true);
    assert.ok(Array.isArray(body.data));
    assert.equal(body.data.length, 1);
    assert.equal(body.data[0].revieweeId, 2);
  });
});