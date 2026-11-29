
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createTrustSafetyService,
} = require("../services/trustSafetyService");

function createMockPrisma() {
  return {
    task: {
      findUnique: async () => null,
      update: async () => null,
    },
  };
}

test("flags an existing task successfully", async () => {
  const prisma = createMockPrisma();

  prisma.task.findUnique = async () => ({
    id: 1,
    flagged: false,
  });

  prisma.task.update = async ({ where, data }) => ({
    id: where.id,
    flagged: data.flagged,
  });

  const service = createTrustSafetyService({ prisma });

  const result = await service.flagTask({
    taskId: 1,
    userId: 2,
  });

  assert.deepEqual(result, {
    id: 1,
    flagged: true,
  });
});

test("throws 404 when task does not exist", async () => {
  const prisma = createMockPrisma();
  const service = createTrustSafetyService({ prisma });

  await assert.rejects(
    () => service.flagTask({ taskId: 99, userId: 2 }),
    {
      message: "Task not found",
      statusCode: 404,
    }
  );
});

test("rejects invalid task ID", async () => {
  const prisma = createMockPrisma();
  const service = createTrustSafetyService({ prisma });

  await assert.rejects(
    () => service.flagTask({ taskId: -1, userId: 2 }),
    {
      message: "Invalid task ID",
      statusCode: 400,
    }
  );
});

test("rejects invalid user ID", async () => {
  const prisma = createMockPrisma();
  const service = createTrustSafetyService({ prisma });

  await assert.rejects(
    () => service.flagTask({ taskId: 1, userId: 0 }),
    {
      message: "Invalid user ID",
      statusCode: 401,
    }
  );
});

test("does not update an already flagged task", async () => {
  const prisma = createMockPrisma();

  let updateCalled = false;

  prisma.task.findUnique = async () => ({
    id: 1,
    flagged: true,
  });

  prisma.task.update = async () => {
    updateCalled = true;
  };

  const service = createTrustSafetyService({ prisma });

  const result = await service.flagTask({
    taskId: 1,
    userId: 2,
  });

  assert.deepEqual(result, {
    id: 1,
    flagged: true,
  });

  assert.equal(updateCalled, false);
});
