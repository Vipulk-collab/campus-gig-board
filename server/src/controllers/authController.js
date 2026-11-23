const bcrypt = require("bcryptjs");

const prisma = require("../utils/prisma");
const { generateToken } = require("../utils/jwt");
const {
    registerSchema,
    loginSchema,
} = require("../validators/authValidator");

const register = async (req, res) => {
    try {
        const result = registerSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                error: result.error.issues[0].message,
            });
        }

        const { name, email, password } = result.data;

        const normalizedEmail = email.toLowerCase().trim();

        // Check allowed college email domains
        const allowedDomains = (
            process.env.COLLEGE_EMAIL_DOMAINS ||
            process.env.COLLEGE_EMAIL_DOMAIN ||
            ""
        )
            .split(",")
            .map((domain) => domain.trim().toLowerCase())
            .filter(Boolean);

        if (allowedDomains.length > 0) {
            const emailDomain = normalizedEmail.split("@")[1]?.toLowerCase();
            const isAllowedDomain = allowedDomains.some(
                (domain) =>
                    emailDomain === domain ||
                    emailDomain?.endsWith(`.${domain}`)
            );

            if (!isAllowedDomain) {
                return res.status(400).json({
                    success: false,
                    error: "Please use your college email address",
                });
            }
        }

        // Check duplicate email
        const existingUser = await prisma.user.findUnique({
            where: {
                email: normalizedEmail,
            },
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                error: "Email is already registered",
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Create user
        const user = await prisma.user.create({
            data: {
                name,
                email: normalizedEmail,
                passwordHash,
                skills: [],
            },
        });

        return res.status(201).json({
            success: true,
            data: {
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    bio: user.bio,
                    skills: user.skills,
                    avgRating: user.avgRating,
                    totalReviews: user.totalReviews,
                    activeGigsCount: user.activeGigsCount,
                },
            },
        });
    } catch (error) {
        console.error("Register error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};


const login = async (req, res) => {
    try {
        const result = loginSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                error: result.error.issues[0].message,
            });
        }

        const { email, password } = result.data;

        const normalizedEmail = email.toLowerCase().trim();

        const user = await prisma.user.findUnique({
            where: {
                email: normalizedEmail,
            },
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                error: "Invalid email or password",
            });
        }

        const passwordMatches = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                error: "Invalid email or password",
            });
        }

        const token = generateToken(user.id);

        return res.status(200).json({
            success: true,
            data: {
                token,
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    bio: user.bio,
                    skills: user.skills,
                    avgRating: user.avgRating,
                    totalReviews: user.totalReviews,
                    activeGigsCount: user.activeGigsCount,
                },
            },
        });
    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error",
        });
    }
};


module.exports = {
    register,
    login,
};