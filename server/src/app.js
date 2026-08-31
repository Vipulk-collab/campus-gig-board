const express = require("express");
const cors = require("cors");
require("dotenv").config();

const prisma = require("./utils/prisma");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Campus Gig Board API is running"
    });
});

app.get("/api/test-db", async (req, res) => {
    try {
        const users = await prisma.user.count();

        res.json({
            success: true,
            data: {
                userCount: users
            }
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            error: "Database connection failed"
        });
    }
});

module.exports = app;