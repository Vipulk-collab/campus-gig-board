
function createApplicationsController(service) {
    function getUserId(req) {
        const userId = req.user?.userId;

        if (!Number.isInteger(userId) || userId <= 0) {
            const error = new Error("Authentication required");
            error.statusCode = 401;
            throw error;
        }

        return userId;
    }

    function getId(value, label) {
        const id = Number(value);

        if (!Number.isSafeInteger(id) || id <= 0) {
            const error = new Error(`Invalid ${label}`);
            error.statusCode = 400;
            throw error;
        }

        return id;
    }

    function handleError(res, error) {
        const statusCode = error.statusCode || 500;

        if (statusCode === 500) {
            console.error("Applications API error:", error);
        }

        return res.status(statusCode).json({
            success: false,
            error: statusCode === 500
                ? "Internal server error"
                : error.message,
        });
    }

    function endpoint(handler) {
        return async (req, res) => {
            try {
                const data = await handler(req);

                return res.status(200).json({
                    success: true,
                    data,
                });
            } catch (error) {
                return handleError(res, error);
            }
        };
    }

    return {
        apply: endpoint((req) => {
            const userId = getUserId(req);
            const taskId = getId(req.params.id, "task ID");
            const { message = null } = req.body || {};

            if (
                message !== null &&
                (typeof message !== "string" || message.length > 2000)
            ) {
                const error = new Error(
                    "Message must be a string of at most 2000 characters"
                );
                error.statusCode = 400;
                throw error;
            }

            return service.applyToTask(
                userId,
                taskId,
                message?.trim() || null
            );
        }),

        listForTask: endpoint((req) => {
            return service.getTaskApplications(
                getUserId(req),
                getId(req.params.id, "task ID")
            );
        }),

        listMine: endpoint((req) => {
            return service.getMyApplications(getUserId(req));
        }),

        accept: endpoint((req) => {
            return service.acceptApplication(
                getUserId(req),
                getId(req.params.id, "application ID")
            );
        }),

        reject: endpoint((req) => {
            return service.rejectApplication(
                getUserId(req),
                getId(req.params.id, "application ID")
            );
        }),

        withdraw: endpoint((req) => {
            return service.withdrawApplication(
                getUserId(req),
                getId(req.params.id, "application ID")
            );
        }),
    };
}

module.exports = { createApplicationsController };
