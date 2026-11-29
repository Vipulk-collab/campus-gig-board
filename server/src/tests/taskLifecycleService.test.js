
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  createTaskLifecycleService,
  TaskLifecycleError,
} = require("../services/taskLifecycleService");


function createPrisma(task, options = {}) {
  let findCount = 0;

  return {
    task: {
      findUnique: async () => {
        findCount++;

        if (!task) {
          return null;
        }

        if (findCount === 1) {
          return { ...task };
        }

        return {
          ...task,
          status: options.newStatus || task.status,
        };
      },

      updateMany: async () => ({
        count: options.updateCount ?? 1,
      }),
    },

    notification: {
      create: async ({ data }) => {
        if (options.notificationData) {
          options.notificationData.push(data);
        }

        return { id: 500, ...data };
      },
    },
  };
}


function makeTask(overrides = {}) {
  return {
    id: "task-1",
    status: "assigned",
    assignedTo: "student-1",
    ownerId: "owner-1",
    ...overrides,
  };
}

test("assigned student can start a task", async () => {
  const prisma = createPrisma(makeTask(), {
    newStatus: "in_progress",
  });

  const service = createTaskLifecycleService({ prisma });

  const result = await service.updateTaskStatus({
    taskId: "task-1",
    userId: "student-1",
    status: "in_progress",
  });

  assert.equal(result.status, "in_progress");
});

test("task owner can complete an in-progress task", async () => {
  const prisma = createPrisma(
    makeTask({ status: "in_progress" }),
    { newStatus: "completed" }
  );

  const service = createTaskLifecycleService({ prisma });

  const result = await service.updateTaskStatus({
    taskId: "task-1",
    userId: "owner-1",
    status: "completed",
  });

  assert.equal(result.status, "completed");
});

test("missing task returns 404", async () => {
  const service = createTaskLifecycleService({
    prisma: createPrisma(null),
  });

  await assert.rejects(
    service.updateTaskStatus({
      taskId: "missing-task",
      userId: "student-1",
      status: "in_progress",
    }),
    (error) => {
      assert.ok(error instanceof TaskLifecycleError);
      assert.equal(error.statusCode, 404);
      assert.equal(error.message, "Task not found");
      return true;
    }
  );
});

test("unassigned student cannot start a task", async () => {
  const service = createTaskLifecycleService({
    prisma: createPrisma(makeTask()),
  });

  await assert.rejects(
    service.updateTaskStatus({
      taskId: "task-1",
      userId: "student-2",
      status: "in_progress",
    }),
    (error) => error.statusCode === 403
  );
});

test("non-owner cannot complete a task", async () => {
  const service = createTaskLifecycleService({
    prisma: createPrisma(
      makeTask({ status: "in_progress" })
    ),
  });

  await assert.rejects(
    service.updateTaskStatus({
      taskId: "task-1",
      userId: "student-1",
      status: "completed",
    }),
    (error) => error.statusCode === 403
  );
});

test("assigned task cannot transition directly to completed", async () => {
  const service = createTaskLifecycleService({
    prisma: createPrisma(makeTask()),
  });

  await assert.rejects(
    service.updateTaskStatus({
      taskId: "task-1",
      userId: "student-1",
      status: "completed",
    }),
    (error) => error.statusCode === 400
  );
});

test("completed task cannot transition again", async () => {
  const service = createTaskLifecycleService({
    prisma: createPrisma(
      makeTask({ status: "completed" })
    ),
  });

  await assert.rejects(
    service.updateTaskStatus({
      taskId: "task-1",
      userId: "owner-1",
      status: "in_progress",
    }),
    (error) => error.statusCode === 400
  );
});

test("unsupported status is rejected", async () => {
  const service = createTaskLifecycleService({
    prisma: createPrisma(makeTask()),
  });

  await assert.rejects(
    service.updateTaskStatus({
      taskId: "task-1",
      userId: "student-1",
      status: "cancelled",
    }),
    (error) => error.statusCode === 400
  );
});

test("missing inputs are rejected", async () => {
  const service = createTaskLifecycleService({
    prisma: createPrisma(makeTask()),
  });

  await assert.rejects(
    service.updateTaskStatus({
      taskId: "task-1",
      userId: "",
      status: "in_progress",
    }),
    (error) => error.statusCode === 400
  );
});

test("concurrent status change returns 409", async () => {
  const service = createTaskLifecycleService({
    prisma: createPrisma(makeTask(), {
      updateCount: 0,
    }),
  });

  await assert.rejects(
    service.updateTaskStatus({
      taskId: "task-1",
      userId: "student-1",
      status: "in_progress",
    }),
    (error) => {
      assert.equal(error.statusCode, 409);
      assert.match(error.message, /concurrently/i);
      return true;
    }
  );
});


test("completing a task creates a task_completed notification", async () => {
  const notificationData = [];

  const prisma = createPrisma(
    makeTask({
      status: "in_progress",
      title: "Build a portfolio",
    }),
    {
      newStatus: "completed",
      notificationData,
    }
  );

  const service = createTaskLifecycleService({ prisma });

  const result = await service.updateTaskStatus({
    taskId: "task-1",
    userId: "owner-1",
    status: "completed",
  });

  assert.equal(result.status, "completed");
  assert.equal(notificationData.length, 1);

  assert.deepEqual(notificationData[0], {
    userId: "student-1",
    type: "task_completed",
    message: 'The task "Build a portfolio" has been completed.',
    relatedTaskId: "task-1",
  });
});
