require("dotenv").config();

const express = require("express");

const cors = require("cors");

const authRoutes = require("./routes/auth");
const usersRoutes = require("./routes/users");

const app = express();
const taskRoutes = require("./routes/tasks");

app.use(cors());
app.use(express.json());

app.use("/api/tasks", taskRoutes);

app.get("/", (req, res) => {
	res.json({ message: "Campus Gig Board API is running" });
});

app.get("/api/health", (req, res) => {
	res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);

module.exports = app;