const prisma = require("../utils/prisma");

const checkTaskOwnership = async (req, res, next) => {
    try {
        const taskId = Number(req.params.id);

        if (Number.isNaN(taskId)) {
            return res.status(400).json({
                success: false,
                error: "Invalid task ID",
            });
        }

        const task = await prisma.task.findUnique({
            where: {
                id: taskId,
            },
        });

        if (!task) {
            return res.status(404).json({
                success: false,
                error: "Task not found",
            });
        }

        if (task.ownerId !== req.user.userId) {
            return res.status(403).json({
                success: false,
                error: "You are not allowed to modify this task",
            });
        }

        // Store task so the controller doesn't need to query it again
        req.task = task;

        next();
    } catch (error) {
        console.error("Ownership check error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};

module.exports = {
    checkTaskOwnership,
};