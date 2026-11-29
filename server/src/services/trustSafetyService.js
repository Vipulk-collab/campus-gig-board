
function createTrustSafetyService({ prisma }) {
  async function flagTask({ taskId, userId }) {
    if (!Number.isSafeInteger(taskId) || taskId <= 0) {
      const error = new Error("Invalid task ID");
      error.statusCode = 400;
      throw error;
    }

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      const error = new Error("Invalid user ID");
      error.statusCode = 401;
      throw error;
    }

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        flagged: true,
      },
    });

    if (!task) {
      const error = new Error("Task not found");
      error.statusCode = 404;
      throw error;
    }

    if (task.flagged) {
      return task;
    }

    return prisma.task.update({
      where: { id: taskId },
      data: {
        flagged: true,
      },
      select: {
        id: true,
        flagged: true,
      },
    });
  }

  return { flagTask };
}

module.exports = { createTrustSafetyService };
