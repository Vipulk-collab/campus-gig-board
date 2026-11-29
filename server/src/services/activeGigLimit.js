
const ACTIVE_GIG_LIMIT = 10;

const ACTIVE_TASK_STATUSES = [
  "open",
  "assigned",
  "in_progress",
];

async function assertActiveGigLimit({
  prisma,
  ownerId,
  maxActiveGigs = ACTIVE_GIG_LIMIT,
}) {
  if (!Number.isSafeInteger(ownerId) || ownerId <= 0) {
    const error = new Error("Invalid user ID");
    error.statusCode = 400;
    throw error;
  }

  if (!Number.isSafeInteger(maxActiveGigs) || maxActiveGigs <= 0) {
    throw new Error("Invalid active gig limit");
  }

  const activeGigCount = await prisma.task.count({
    where: {
      ownerId,
      status: {
        in: ACTIVE_TASK_STATUSES,
      },
    },
  });

  if (activeGigCount >= maxActiveGigs) {
    const error = new Error(
      `You can post a maximum of ${maxActiveGigs} active gigs`
    );
    error.statusCode = 409;
    throw error;
  }

  return activeGigCount;
}

module.exports = {
  assertActiveGigLimit,
  ACTIVE_GIG_LIMIT,
  ACTIVE_TASK_STATUSES,
};
