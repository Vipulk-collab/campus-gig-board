"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch } from "@/lib/api";
import type { Application, Task, TaskStatus } from "@/lib/types";

export default function MyGigsPage() {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const [tasks, setTasks] = useState<Task[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [busyAction, setBusyAction] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadTasks = useCallback(async () => {
    try {
      const [ownedResponse, assignedResponse, inProgressResponse, completedResponse] = await Promise.all([
        apiFetch<Task[]>("/api/tasks/mine"),
        apiFetch<Task[]>("/api/tasks?status=assigned"),
        apiFetch<Task[]>("/api/tasks?status=in_progress"),
        apiFetch<Task[]>("/api/tasks?status=completed"),
      ]);
      const tasksById = new Map<number, Task>();
      for (const task of ownedResponse.data) tasksById.set(task.id, task);
      for (const task of [
        ...assignedResponse.data,
        ...inProgressResponse.data,
        ...completedResponse.data,
      ]) {
        if (task.assignedTo === userId) tasksById.set(task.id, task);
      }
      setTasks([...tasksById.values()].sort((first, second) =>
        new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
      ));
      setError("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load your gigs");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (user) void Promise.resolve().then(loadTasks);
  }, [loadTasks, user]);

  async function loadApplications(taskId: number) {
    setSelectedTaskId(taskId);
    setApplicationsLoading(true);
    setError("");
    try {
      const response = await apiFetch<Application[]>(`/api/tasks/${taskId}/applications`);
      setApplications(response.data);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load applications");
      setApplications([]);
    } finally {
      setApplicationsLoading(false);
    }
  }

  async function updateApplication(applicationId: number, action: "accept" | "reject") {
    setError("");
    setSuccess("");
    setBusyAction(`application-${applicationId}`);
    try {
      await apiFetch<Application>(`/api/applications/${applicationId}/${action}`, { method: "PATCH" });
      setSuccess(`Application ${action === "accept" ? "accepted" : "rejected"}.`);
      if (selectedTaskId !== null) await loadApplications(selectedTaskId);
      await loadTasks();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : `Could not ${action} application`);
    } finally {
      setBusyAction("");
    }
  }

  async function updateStatus(task: Task, status: Extract<TaskStatus, "in_progress" | "completed">) {
    setError("");
    setSuccess("");
    setBusyAction(`task-${task.id}`);
    try {
      await apiFetch<Task>(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setSuccess(status === "completed" ? "Gig marked complete." : "Gig marked as in progress.");
      await loadTasks();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update gig status");
    } finally {
      setBusyAction("");
    }
  }

  if (authLoading || (user && loading)) {
    return <main className="account-page"><p className="status-message">Loading your gigs...</p></main>;
  }

  if (!user) {
    return (
      <main className="account-page">
        <div className="status-message">Log in to manage your gigs. <Link href="/login?next=%2Fmy-gigs">Log in</Link></div>
      </main>
    );
  }

  return (
    <main className="account-page">
      <div className="board-header">
        <div>
          <p className="section-kicker">Your workboard</p>
          <h1 className="page-title">My gigs</h1>
        </div>
        <Link className="primary-button button-link" href="/gigs/new">Post a gig</Link>
      </div>

      {error && <p className="form-message error-message" role="alert">{error}</p>}
      {success && <p className="form-message success-message" role="status">{success}</p>}

      {tasks.length === 0 ? (
        <div className="empty-state">
          <h2>You have not posted a gig yet</h2>
          <p>Create a listing and find a student to help.</p>
          <Link className="primary-button button-link" href="/gigs/new">Post your first gig</Link>
        </div>
      ) : (
        <div className="account-list">
          {tasks.map((task) => (
            <article className="account-card" key={task.id}>
              <div className="account-card-heading">
                <div>
                  <span className="category-tag">{task.category.replaceAll("_", " ")}</span>
                  <h2><Link href={`/gigs/${task.id}`}>{task.title}</Link></h2>
                </div>
                <span className={`status-pill status-${task.status}`}>{task.status.replaceAll("_", " ")}</span>
              </div>
              <p>{task.description}</p>
              <div className="account-card-actions">
                {task.status === "open" && (
                  <button className="secondary-button" type="button" onClick={() => void loadApplications(task.id)} disabled={applicationsLoading && selectedTaskId === task.id}>
                    {applicationsLoading && selectedTaskId === task.id ? "Loading applications..." : selectedTaskId === task.id ? "Refresh applications" : "View applications"}
                  </button>
                )}
                {task.status === "in_progress" && task.ownerId === user.id && (
                  <button className="primary-button" type="button" disabled={busyAction === `task-${task.id}`} onClick={() => void updateStatus(task, "completed")}>
                    {busyAction === `task-${task.id}` ? "Updating..." : "Mark complete"}
                  </button>
                )}
                {task.status === "assigned" && task.assignedTo === user.id && (
                  <button className="primary-button" type="button" disabled={busyAction === `task-${task.id}`} onClick={() => void updateStatus(task, "in_progress")}>
                    {busyAction === `task-${task.id}` ? "Updating..." : "Start gig"}
                  </button>
                )}
                {task.status === "completed" && task.assignedTo !== null && (
                  <Link className="secondary-button button-link" href={`/gigs/${task.id}#review`}>
                    Review this gig
                  </Link>
                )}
              </div>

              {selectedTaskId === task.id && (
                <section className="application-panel" aria-label={`Applications for ${task.title}`}>
                  <h3>Applications</h3>
                  {applicationsLoading ? <p>Loading applications...</p> : applications.length === 0 ? (
                    <p>No applications yet.</p>
                  ) : applications.map((application) => (
                    <div className="application-row" key={application.id}>
                      <div>
                        {application.applicant ? (
                          <Link
                            className="applicant-profile-link"
                            href={`/users/${application.applicant.id}`}
                          >
                            {application.applicant.name}
                          </Link>
                        ) : (
                          <strong>Student</strong>
                        )}
                        <span className="rating-copy">
                          {application.applicant?.totalReviews
                            ? `${Number(application.applicant.avgRating).toFixed(1)} / 5 · ${application.applicant.totalReviews} reviews`
                            : "No reviews yet"}
                        </span>
                        {application.message && <p>{application.message}</p>}
                        <span className={`status-pill status-${application.status}`}>{application.status}</span>
                      </div>
                      {task.status === "open" && application.status === "pending" && (
                        <div className="application-actions">
                          <button className="primary-button" type="button" disabled={busyAction === `application-${application.id}`} onClick={() => void updateApplication(application.id, "accept")}>Accept</button>
                          <button className="secondary-button" type="button" disabled={busyAction === `application-${application.id}`} onClick={() => void updateApplication(application.id, "reject")}>Reject</button>
                        </div>
                      )}
                    </div>
                  ))}
                </section>
              )}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
