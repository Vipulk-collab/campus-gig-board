const prisma = require("../utils/prisma");

const sanitizeUser = (user) => {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        bio: user.bio,
        skills: user.skills,
        avgRating: user.avgRating,
        totalReviews: user.totalReviews,
        activeGigsCount: user.activeGigsCount,
        createdAt: user.createdAt,
    };
};


const getMe = async (req, res) => {
    try {
        const user = await prisma.user.findUnique({
            where: {
                id: req.user.userId,
            },
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                error: "User not found",
            });
        }

        return res.json({
            success: true,
            data: sanitizeUser(user),
        });
    } catch (error) {
        console.error("Get me error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};


const updateMe = async (req, res) => {
    try {
        const { name, bio, skills } = req.body;

        const data = {};

        if (name !== undefined) {
            data.name = name;
        }

        if (bio !== undefined) {
            data.bio = bio;
        }

        if (skills !== undefined) {
            data.skills = skills;
        }

        const user = await prisma.user.update({
            where: {
                id: req.user.userId,
            },
            data,
        });

        return res.json({
            success: true,
            data: sanitizeUser(user),
        });
    } catch (error) {
        console.error("Update me error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};


const getPublicProfile = async (req, res) => {
    try {
        const userId = Number(req.params.id);

        if (Number.isNaN(userId)) {
            return res.status(400).json({
                success: false,
                error: "Invalid user ID",
            });
        }

        const user = await prisma.user.findUnique({
            where: {
                id: userId,
            },
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                error: "User not found",
            });
        }

        return res.json({
            success: true,
            data: sanitizeUser(user),
        });
    } catch (error) {
        console.error("Get profile error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};


module.exports = {
    getMe,
    updateMe,
    getPublicProfile,
};