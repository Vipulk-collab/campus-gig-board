
const VALID_TRANSITIONS = {
  assigned: "in_progress",
  in_progress: "completed",
};

class TaskLifecycleError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = "TaskLifecycleError";
    this.statusCode = statusCode;
  }
}

function createTaskLifecycleService({ prisma }) {
  if (!prisma || !prisma.task) {
    throw new Error("A valid Prisma client is required");
  }

  async function updateTaskStatus({ taskId, userId, status }) {
    if (!taskId || !userId || !status) {
      throw new TaskLifecycleError(
        "Task ID, user ID and status are required",
        400
      );
    }

    const task = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      throw new TaskLifecycleError("Task not found", 404);
    }

    const expectedStatus = VALID_TRANSITIONS[task.status];

    if (!expectedStatus || expectedStatus !== status) {
      throw new TaskLifecycleError(
        `Invalid status transition: ${task.status} -> ${status}`,
        400
      );
    }

    if (
      task.status === "assigned" &&
      task.assignedTo !== userId
    ) {
      throw new TaskLifecycleError(
        "Only the assigned student can start this task",
        403
      );
    }

    if (
      task.status === "in_progress" &&
      task.ownerId !== userId
    ) {
      throw new TaskLifecycleError(
        "Only the task owner can mark this task as completed",
        403
      );
    }

    // Use a conditional update to prevent a concurrent request
    // from changing the task after we have checked its status.
    const result = await prisma.task.updateMany({
      where: {
        id: taskId,
        status: task.status,
        ...(task.status === "assigned"
          ? { assignedTo: userId }
          : { ownerId: userId }),
      },
      data: {
        status,
      },
    });

    if (result.count !== 1) {
      throw new TaskLifecycleError(
        "Task status changed concurrently. Please retry.",
        409
      );
    }

const updatedTask = await prisma.task.findUnique({
    where: { id: taskId },
});

// Notify the assigned student when the task is completed.
if (status === "completed" && prisma.notification?.create) {
    try {
        await prisma.notification.create({
            data: {
                userId: updatedTask.assignedTo,
                type: "task_completed",
                message: `The task "${updatedTask.title}" has been completed.`,
                relatedTaskId: updatedTask.id,
            },
        });
    } catch (notificationError) {
        console.error(
            "Failed to create task-completed notification:",
            notificationError
        );
    }
}

return updatedTask;

  }

  return {
    updateTaskStatus,
  };
}

module.exports = {
  createTaskLifecycleService,
  TaskLifecycleError,
};
