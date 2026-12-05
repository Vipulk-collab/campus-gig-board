export type User = {
  id: number;
  name: string;
  email: string;
  bio?: string | null;
  skills?: string[];
  avgRating?: number | string;
  totalReviews?: number;
  activeGigsCount?: number;
};

export type TaskStatus =
  | "open"
  | "assigned"
  | "in_progress"
  | "completed"
  | "cancelled";

export type TaskCategory =
  | "TUTORING"
  | "DELIVERY"
  | "DESIGN"
  | "CODING"
  | "WRITING"
  | "EVENT_HELP"
  | "OTHER";

export type Task = {
  id: number;
  ownerId: number;
  title: string;
  description: string;
  category: TaskCategory;
  reward: number | string;
  deadline: string;
  location: string;
  status: TaskStatus;
  assignedTo: number | null;
  createdAt: string;
};

export type ApplicationStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "withdrawn";

export type Application = {
  id: number;
  taskId: number;
  applicantId: number;
  message: string | null;
  status: ApplicationStatus;
  appliedAt: string;
  applicant?: Pick<User, "id" | "name" | "avgRating" | "totalReviews"> | null;
  task?: Pick<Task, "id" | "ownerId" | "title" | "status" | "reward" | "deadline"> | null;
};

export type Review = {
  id: number;
  taskId: number;
  reviewerId: number;
  revieweeId: number;
  rating: number;
  comment: string | null;
  createdAt: string;
};
