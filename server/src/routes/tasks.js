const express = require("express");

const {
    createTask,
    getTasks,
    getTaskById,
    getMyTasks,
    updateTask,
    deleteTask,
} = require("../controllers/tasksController");

const {
    verifyToken,
} = require("../middleware/auth");

const {
    checkTaskOwnership,
} = require("../middleware/ownerhip");

const router = express.Router();

router.post("/", verifyToken, createTask);

router.get("/", getTasks);

router.get("/mine", verifyToken, getMyTasks);

router.get("/:id", getTaskById);

router.delete(
    "/:id",
    verifyToken,
    checkTaskOwnership,
    deleteTask,
    updateTask
);

router.put(
    "/:id",
    verifyToken,
    checkTaskOwnership,
    updateTask,
    deleteTask
);

module.exports = router;