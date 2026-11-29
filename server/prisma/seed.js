
require("dotenv").config();

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

const TEST_PASSWORD = "CampusGig@123";

async function ensureUser({ name, email, bio, skills }) {
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);

  return prisma.user.upsert({
    where: { email },
    update: { name, bio, skills, passwordHash },
    create: { name, email, bio, skills, passwordHash },
  });
}

async function ensureTask(data) {
  const existing = await prisma.task.findFirst({
    where: {
      ownerId: data.ownerId,
      title: data.title,
    },
  });

  if (existing) {
    return prisma.task.update({
      where: { id: existing.id },
      data,
    });
  }

  return prisma.task.create({ data });
}

async function ensureApplication(data) {
  return prisma.application.upsert({
    where: {
      taskId_applicantId: {
        taskId: data.taskId,
        applicantId: data.applicantId,
      },
    },
    update: { message: data.message, status: data.status },
    create: data,
  });
}

async function ensureReview(data) {
  return prisma.review.upsert({
    where: {
      taskId_reviewerId: {
        taskId: data.taskId,
        reviewerId: data.reviewerId,
      },
    },
    update: {
      revieweeId: data.revieweeId,
      rating: data.rating,
      comment: data.comment,
    },
    create: data,
  });
}

async function ensureNotification(data) {
  const existing = await prisma.notification.findFirst({
    where: {
      userId: data.userId,
      type: data.type,
      message: data.message,
      relatedTaskId: data.relatedTaskId,
    },
  });

  if (existing) return existing;

  return prisma.notification.create({ data });
}

async function main() {
  console.log("Starting Campus Gig Board seed...");

  // 1. Create test users
  const owner = await ensureUser({
    name: "Aarav Sharma",
    email: "aarav.seed@campusgig.test",
    bio: "Computer Science student interested in technology.",
    skills: ["JavaScript", "React", "Node.js"],
  });

  const student1 = await ensureUser({
    name: "Priya Reddy",
    email: "priya.seed@campusgig.test",
    bio: "Full-stack developer and problem solver.",
    skills: ["Python", "Java", "SQL"],
  });

  const student2 = await ensureUser({
    name: "Rahul Kumar",
    email: "rahul.seed@campusgig.test",
    bio: "Creative student interested in design and development.",
    skills: ["UI Design", "Figma", "HTML", "CSS"],
  });

  const student3 = await ensureUser({
    name: "Sneha Patel",
    email: "sneha.seed@campusgig.test",
    bio: "Student interested in tutoring and technical projects.",
    skills: ["Python", "Machine Learning", "Tutoring"],
  });

  console.log("Users created.");

  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  // 2. Create tasks covering different lifecycle states

  const openTask = await ensureTask({
    ownerId: owner.id,
    title: "[SEED] Build a React landing page",
    description: "Create a responsive landing page for a student project.",
    category: "CODING",
    reward: "800.00",
    deadline: nextWeek,
    location: "Online",
    status: "open",
    assignedTo: null,
    flagged: false,
  });

  const flaggedTask = await ensureTask({
    ownerId: owner.id,
    title: "[SEED] Flagged design task",
    description: "Sample task for testing Trust and Safety.",
    category: "DESIGN",
    reward: "500.00",
    deadline: nextWeek,
    location: "Online",
    status: "open",
    assignedTo: null,
    flagged: true,
  });

  const assignedTask = await ensureTask({
    ownerId: owner.id,
    title: "[SEED] Create a portfolio website",
    description: "Build a personal portfolio website.",
    category: "CODING",
    reward: "1200.00",
    deadline: nextWeek,
    location: "Online",
    status: "assigned",
    assignedTo: student1.id,
    flagged: false,
  });

  const progressTask = await ensureTask({
    ownerId: student3.id,
    title: "[SEED] Prepare Python tutoring material",
    description: "Prepare beginner-friendly Python learning material.",
    category: "TUTORING",
    reward: "600.00",
    deadline: nextWeek,
    location: "Campus",
    status: "in_progress",
    assignedTo: student2.id,
    flagged: false,
  });

  const completedTask = await ensureTask({
    ownerId: owner.id,
    title: "[SEED] Complete database assignment",
    description: "Create and document a relational database assignment.",
    category: "CODING",
    reward: "700.00",
    deadline: tomorrow,
    location: "Online",
    status: "completed",
    assignedTo: student1.id,
    flagged: false,
  });

  console.log("Main tasks created.");

  // 3. Create applications with all four statuses

  await ensureApplication({
    taskId: openTask.id,
    applicantId: student1.id,
    message: "I have experience with React.",
    status: "pending",
  });

  await ensureApplication({
    taskId: openTask.id,
    applicantId: student2.id,
    message: "I would like to work on this project.",
    status: "withdrawn",
  });

  await ensureApplication({
    taskId: assignedTask.id,
    applicantId: student1.id,
    message: "I can complete this portfolio.",
    status: "accepted",
  });

  await ensureApplication({
    taskId: assignedTask.id,
    applicantId: student2.id,
    message: "I am interested in this task.",
    status: "rejected",
  });

  console.log("Applications created.");

  // 4. Create reviews for the completed task

  await ensureReview({
    taskId: completedTask.id,
    reviewerId: owner.id,
    revieweeId: student1.id,
    rating: 5,
    comment: "Excellent work and completed on time.",
  });

  await ensureReview({
    taskId: completedTask.id,
    reviewerId: student1.id,
    revieweeId: owner.id,
    rating: 4,
    comment: "Clear requirements and good communication.",
  });

  // Recalculate rating statistics for seeded reviews
  for (const user of [owner, student1, student2, student3]) {
    const stats = await prisma.review.aggregate({
      where: { revieweeId: user.id },
      _avg: { rating: true },
      _count: { _all: true },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: {
        avgRating: stats._avg.rating ?? 0,
        totalReviews: stats._count._all,
      },
    });
  }

  console.log("Reviews created.");

  // 5. Create all supported notification types

  await ensureNotification({
    userId: owner.id,
    type: "new_application",
    message: `Your task "${openTask.title}" received a new application.`,
    relatedTaskId: openTask.id,
  });

  await ensureNotification({
    userId: student1.id,
    type: "application_accepted",
    message: `Your application for "${assignedTask.title}" has been accepted.`,
    relatedTaskId: assignedTask.id,
  });

  await ensureNotification({
  userId: student1.id,
  type: "task_completed",
  message: `The task "${completedTask.title}" has been completed.`,
  relatedTaskId: completedTask.id,
});

  await ensureNotification({
    userId: student1.id,
    type: "new_review",
    message: `You received a new review for "${completedTask.title}".`,
    relatedTaskId: completedTask.id,
  });

  console.log("Notifications created.");

  // 6. Create ten active tasks to test the active gig limit
  // Sneha already owns one in-progress task, so create nine more to reach ten.

  for (let i = 1; i <= 9; i++) {
    await ensureTask({
      ownerId: student3.id,
      title: `[SEED] Active limit task ${String(i).padStart(2, "0")}`,
      description: "Sample active task for testing the gig limit.",
      category: "OTHER",
      reward: "100.00",
      deadline: nextWeek,
      location: "Online",
      status: "open",
      assignedTo: null,
      flagged: false,
    });
  }

  const activeCount = await prisma.task.count({
    where: {
      ownerId: student3.id,
      status: { in: ["open", "assigned", "in_progress"] },
    },
  });

  console.log("\nSeed completed successfully!");
  console.log("--------------------------------");
  console.log("Test users:");
  console.log("Owner:   aarav.seed@campusgig.test");
  console.log("Student: priya.seed@campusgig.test");
  console.log("Student: rahul.seed@campusgig.test");
  console.log("Student: sneha.seed@campusgig.test");
  console.log("Password for all: " + TEST_PASSWORD);
  console.log("--------------------------------");
  console.log("Active tasks for Sneha:", activeCount);
  console.log("Expected active gig limit: 10");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
