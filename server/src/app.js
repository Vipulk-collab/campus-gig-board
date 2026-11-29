
require("dotenv").config();

const express = require("express");
const cors = require("cors");

// vipul's existing routes
const authRoutes = require("./routes/auth");
const usersRoutes = require("./routes/users");
const taskRoutes = require("./routes/tasks");

// Bandhavya's route factories
const {
  createApplicationsRouter,
} = require("./routes/applications");

const {
  createTaskLifecycleRouter,
} = require("./routes/taskLifecycleRoutes");

const {
  createReviewsRouter,
} = require("./routes/reviewsRoutes");

const {
  createNotificationsRouter,
} = require("./routes/notificationsRoutes");

const {
  createTrustSafetyRouter,
} = require("./routes/trustSafetyRoutes");

const app = express();

app.use(cors());
app.use(express.json());

// vipul's existing routes
app.use("/api/tasks", taskRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);

// Health checks
app.get("/", (req, res) => {
  res.json({ message: "Campus Gig Board API is running" });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Module configuration
let applicationsConfigured = false;
let taskLifecycleConfigured = false;
let reviewsConfigured = false;
let notificationsConfigured = false;
let trustSafetyConfigured = false;

function configureApplications({ prisma, authMiddleware }) {
  if (applicationsConfigured) {
    throw new Error("Applications routes are already configured");
  }

  app.use(
    "/api",
    createApplicationsRouter({ prisma, authMiddleware })
  );

  applicationsConfigured = true;
}

function configureTaskLifecycle({ prisma, authMiddleware }) {
  if (taskLifecycleConfigured) {
    throw new Error("Task lifecycle routes are already configured");
  }

  app.use(
    "/api",
    createTaskLifecycleRouter({ prisma, authMiddleware })
  );

  taskLifecycleConfigured = true;
}

function configureReviews({ prisma, authMiddleware }) {
  if (reviewsConfigured) {
    throw new Error("Reviews routes are already configured");
  }

  app.use(
    "/api",
    createReviewsRouter({ prisma, authMiddleware })
  );

  reviewsConfigured = true;
}

function configureNotifications({ prisma, authMiddleware }) {
  if (notificationsConfigured) return;

  app.use(
    "/api",
    createNotificationsRouter({ prisma, authMiddleware })
  );

  notificationsConfigured = true;
}

function configureTrustSafety({ prisma, authMiddleware }) {
  if (trustSafetyConfigured) {
    throw new Error("Trust & Safety routes are already configured");
  }

  app.use(
    "/api",
    createTrustSafetyRouter({ prisma, authMiddleware })
  );

  trustSafetyConfigured = true;
}

module.exports = app;

module.exports.configureApplications = configureApplications;
module.exports.configureTaskLifecycle = configureTaskLifecycle;
module.exports.configureReviews = configureReviews;
module.exports.configureNotifications = configureNotifications;
module.exports.configureTrustSafety = configureTrustSafety;