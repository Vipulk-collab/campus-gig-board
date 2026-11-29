
const express = require("express");
const {
    createApplicationsController,
} = require("../controllers/applicationsController");
const {
    createApplicationsService,
} = require("../services/applicationsService");

function createApplicationsRouter({ prisma, authMiddleware }) {
    if (!authMiddleware) {
        throw new Error("An authentication middleware is required");
    }

    const router = express.Router();
    const service = createApplicationsService(prisma);
    const controller = createApplicationsController(service);

    router.post("/tasks/:id/applications", authMiddleware, controller.apply);
    router.get("/tasks/:id/applications", authMiddleware, controller.listForTask);
    router.get("/applications/mine", authMiddleware, controller.listMine);

    router.patch("/applications/:id/accept", authMiddleware, controller.accept);
    router.patch("/applications/:id/reject", authMiddleware, controller.reject);
    router.patch("/applications/:id/withdraw", authMiddleware, controller.withdraw);

    return router;
}

module.exports = { createApplicationsRouter };
