const { z } = require("zod");

const taskSchema = z.object({
    title: z
        .string()
        .min(3, "Title must be at least 3 characters")
        .max(200, "Title must be at most 200 characters"),

    description: z
        .string()
        .min(10, "Description must be at least 10 characters"),

    category: z.enum([
        "TUTORING",
        "DELIVERY",
        "DESIGN",
        "CODING",
        "WRITING",
        "EVENT_HELP",
        "OTHER",
    ]),

    reward: z
        .number()
        .min(0, "Reward cannot be negative"),

    deadline: z
        .string()
        .datetime("Invalid deadline format")
        .refine(
            (value) => new Date(value) > new Date(),
            "Deadline must be in the future"
        ),

    location: z
        .string()
        .min(2, "Location is required")
        .max(200),
});
const updateTaskSchema = z.object({
    title: z
        .string()
        .min(3, "Title must be at least 3 characters")
        .max(200)
        .optional(),

    description: z
        .string()
        .min(10, "Description must be at least 10 characters")
        .optional(),

    category: z
        .enum([
            "TUTORING",
            "DELIVERY",
            "DESIGN",
            "CODING",
            "WRITING",
            "EVENT_HELP",
            "OTHER",
        ])
        .optional(),

    reward: z
        .number()
        .min(0, "Reward cannot be negative")
        .optional(),

    deadline: z
        .string()
        .datetime("Invalid deadline format")
        .optional(),

    location: z
        .string()
        .min(2, "Location is required")
        .max(200)
        .optional(),
});

module.exports = {
    taskSchema,
    updateTaskSchema,
};
