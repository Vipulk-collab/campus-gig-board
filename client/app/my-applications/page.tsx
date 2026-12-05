"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch } from "@/lib/api";
import type { Application } from "@/lib/types";

export default function MyApplicationsPage() {
  const { user, loading: authLoading } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadApplications = useCallback(async () => {
    try {
      const response = await apiFetch<Application[]>("/api/applications/mine");
      setApplications(response.data);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load your applications");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void Promise.resolve().then(loadApplications);
  }, [loadApplications, user]);

  async function withdraw(applicationId: number) {
    setBusyId(applicationId);
    setError("");
    setSuccess("");
    try {
      await apiFetch<Application>(`/api/applications/${applicationId}/withdraw`, { method: "PATCH" });
      setSuccess("Application withdrawn.");
      await loadApplications();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not withdraw this application");
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading || (user && loading)) {
    return <main className="account-page"><p className="status-message">Loading your applications...</p></main>;
  }

  if (!user) {
    return (
      <main className="account-page">
        <div className="status-message">Log in to view your applications. <Link href="/login?next=%2Fmy-applications">Log in</Link></div>
      </main>
    );
  }

  return (
    <main className="account-page">
      <div className="board-header">
        <div>
          <p className="section-kicker">Your opportunities</p>
          <h1 className="page-title">My applications</h1>
        </div>
      </div>

      {error && <p className="form-message error-message" role="alert">{error}</p>}
      {success && <p className="form-message success-message" role="status">{success}</p>}

      {applications.length === 0 ? (
        <div className="empty-state">
          <h2>No applications yet</h2>
          <p>Browse open gigs and apply for one that matches your skills.</p>
          <Link className="primary-button button-link" href="/">Browse gigs</Link>
        </div>
      ) : (
        <div className="account-list">
          {applications.map((application) => (
            <article className="account-card" key={application.id}>
              <div className="account-card-heading">
                <div>
                  <p className="section-kicker">Applied {new Date(application.appliedAt).toLocaleDateString()}</p>
                  <h2>
                    {application.task
                      ? <Link href={`/gigs/${application.task.id}`}>{application.task.title}</Link>
                      : "Gig listing unavailable"}
                  </h2>
                </div>
                <span className={`status-pill status-${application.status}`}>{application.status}</span>
              </div>
              {application.task && (
                <p>Reward: ₹{application.task.reward} · Gig status: {application.task.status.replaceAll("_", " ")}</p>
              )}
              {application.message && <p>{application.message}</p>}
              {application.status === "pending" && (
                <button className="secondary-button" type="button" disabled={busyId === application.id} onClick={() => void withdraw(application.id)}>
                  {busyId === application.id ? "Withdrawing..." : "Withdraw application"}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
