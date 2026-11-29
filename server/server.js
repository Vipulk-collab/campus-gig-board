
require("dotenv").config();

const app = require("./src/app");
const prisma = require("./src/utils/prisma");
const { verifyToken } = require("./src/middleware/auth");

const PORT = process.env.PORT || 5000;

// Configure bandhavya's modules
app.configureApplications({ prisma, authMiddleware: verifyToken });
app.configureTaskLifecycle({ prisma, authMiddleware: verifyToken });
app.configureReviews({ prisma, authMiddleware: verifyToken });
app.configureNotifications({ prisma, authMiddleware: verifyToken });
app.configureTrustSafety({ prisma, authMiddleware: verifyToken });

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Gracefully disconnect Prisma when the server shuts down
process.on("SIGINT", async () => {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
});

process.on("SIGTERM", async () => {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
});
