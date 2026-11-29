
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  assertActiveGigLimit,
  ACTIVE_GIG_LIMIT,
  ACTIVE_TASK_STATUSES,
} = require("../services/activeGigLimit");

function createMockPrisma(activeGigCount) {
  let receivedQuery;

  return {
    task: {
      count: async (args) => {
        receivedQuery = args;
        return activeGigCount;
      },
    },
    getReceivedQuery: () => receivedQuery,
  };
}

test("allows a user with fewer than 10 active gigs", async () => {
  const prisma = createMockPrisma(7);

  const result = await assertActiveGigLimit({
    prisma,
    ownerId: 1,
  });

  assert.equal(result, 7);
});

test("allows a user with 9 active gigs", async () => {
  const prisma = createMockPrisma(9);

  const result = await assertActiveGigLimit({
    prisma,
    ownerId: 1,
  });

  assert.equal(result, 9);
});

test("rejects a user who already has 10 active gigs", async () => {
  const prisma = createMockPrisma(10);

  await assert.rejects(
    () => assertActiveGigLimit({
      prisma,
      ownerId: 1,
    }),
    {
      statusCode: 409,
      message: "You can post a maximum of 10 active gigs",
    }
  );
});

test("counts only open, assigned, and in_progress tasks", async () => {
  const prisma = createMockPrisma(3);

  await assertActiveGigLimit({
    prisma,
    ownerId: 5,
  });

  assert.deepEqual(prisma.getReceivedQuery(), {
    where: {
      ownerId: 5,
      status: {
        in: ["open", "assigned", "in_progress"],
      },
    },
  });
});

test("rejects an invalid owner ID", async () => {
  const prisma = createMockPrisma(0);

  await assert.rejects(
    () => assertActiveGigLimit({
      prisma,
      ownerId: 0,
    }),
    {
      statusCode: 400,
      message: "Invalid user ID",
    }
  );
});

test("supports a configurable active gig limit", async () => {
  const prisma = createMockPrisma(5);

  const result = await assertActiveGigLimit({
    prisma,
    ownerId: 1,
    maxActiveGigs: 6,
  });

  assert.equal(result, 5);
});

test("exports the expected default limit and statuses", () => {
  assert.equal(ACTIVE_GIG_LIMIT, 10);

  assert.deepEqual(ACTIVE_TASK_STATUSES, [
    "open",
    "assigned",
    "in_progress",
  ]);
});
