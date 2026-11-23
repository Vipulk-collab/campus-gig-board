const express = require("express");

const {
    getMe,
    updateMe,
    getPublicProfile,
} = require("../controllers/usersController");

const { verifyToken } = require("../middleware/auth");

const router = express.Router();

router.get("/me", verifyToken, getMe);

router.put("/me", verifyToken, updateMe);

router.get("/:id", getPublicProfile);

module.exports = router;