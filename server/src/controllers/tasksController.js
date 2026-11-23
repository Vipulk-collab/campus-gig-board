const prisma = require("../utils/prisma");

const {
    taskSchema,
    updateTaskSchema,
} = require("../validators/taskValidator");
const getTasks = async (req, res) => {
    try {
        const {
            category,
            search,
            status,
        } = req.query;

        const where = {};

        if (category) {
            where.category = category;
        }

        if (status) {
            where.status = status;
        }

        if (search) {
            where.OR = [
                {
                    title: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
                {
                    description: {
                        contains: search,
                        mode: "insensitive",
                    },
                },
            ];
        }

        const tasks = await prisma.task.findMany({
            where,
            orderBy: {
                createdAt: "desc",
            },
        });

        return res.status(200).json({
            success: true,
            data: tasks,
        });
    } catch (error) {
        console.error("Get tasks error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};

const createTask = async (req, res) => {
    try {
        const result = taskSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                error: result.error.issues[0].message,
            });
        }

        const {
            title,
            description,
            category,
            reward,
            deadline,
            location,
        } = result.data;

        const ownerId = req.user.userId;

        const task = await prisma.task.create({
            data: {
                ownerId,
                title,
                description,
                category,
                reward,
                deadline: new Date(deadline),
                location,
            },
        });

        return res.status(201).json({
            success: true,
            data: task,
        });
    } catch (error) {
        console.error("Create task error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};
const getTaskById = async (req, res) => {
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

        return res.status(200).json({
            success: true,
            data: task,
        });
    } catch (error) {
        console.error("Get task error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};
const updateTask = async (req, res) => {
    try {
        // Task was already fetched by ownership middleware
        const task = req.task;

        // Only open tasks can be edited
        if (task.status !== "open") {
            return res.status(400).json({
                success: false,
                error: "Only open tasks can be edited",
            });
        }

        // Validate incoming data
        const result = updateTaskSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                error: result.error.issues[0].message,
            });
        }

        const data = { ...result.data };

        // Convert deadline string to Date
        if (data.deadline) {
            const deadline = new Date(data.deadline);

            if (deadline <= new Date()) {
                return res.status(400).json({
                    success: false,
                    error: "Deadline must be in the future",
                });
            }

            data.deadline = deadline;
        }

        const updatedTask = await prisma.task.update({
            where: {
                id: task.id,
            },
            data,
        });

        return res.status(200).json({
            success: true,
            data: updatedTask,
        });
    } catch (error) {
        console.error("Update task error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};
const deleteTask = async (req, res) => {
    try {
        const task = req.task;

        // Only open tasks can be deleted
        if (task.status !== "open") {
            return res.status(400).json({
                success: false,
                error: "Only open tasks can be deleted",
            });
        }

        await prisma.task.delete({
            where: {
                id: task.id,
            },
        });

        return res.status(200).json({
            success: true,
            data: {
                message: "Task deleted successfully",
            },
        });
    } catch (error) {
        console.error("Delete task error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};
const getMyTasks = async (req, res) => {
    try {
        const tasks = await prisma.task.findMany({
            where: {
                ownerId: req.user.userId,
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        return res.status(200).json({
            success: true,
            data: tasks,
        });
    } catch (error) {
        console.error("Get my tasks error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};
module.exports = {
    getTasks,
    createTask,
    getTaskById,
    updateTask,
    deleteTask,
    getMyTasks,
};
