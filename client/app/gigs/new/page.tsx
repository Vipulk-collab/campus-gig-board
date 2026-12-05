"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch } from "@/lib/api";
import type { Task, TaskCategory } from "@/lib/types";

const categories: TaskCategory[] = [
  "TUTORING",
  "DELIVERY",
  "DESIGN",
  "CODING",
  "WRITING",
  "EVENT_HELP",
  "OTHER",
];

export default function NewGigPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TaskCategory>("OTHER");
  const [reward, setReward] = useState("");
  const [deadline, setDeadline] = useState("");
  const [location, setLocation] = useState("");
  const [createdTask, setCreatedTask] = useState<Task | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setCreatedTask(null);
    setSubmitting(true);

    try {
      const response = await apiFetch<Task>("/api/tasks", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          reward: Number(reward),
          deadline: new Date(deadline).toISOString(),
          location: location.trim(),
        }),
      });
      setCreatedTask(response.data);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create this gig");
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) {
    return <main className="form-page"><p className="status-message">Checking your account...</p></main>;
  }

  if (!user) {
    return (
      <main className="form-page">
        <div className="form-card">
          <h1 className="form-title">Log in to post a gig</h1>
          <p className="form-intro">Posting a gig is available to signed-in students.</p>
          <Link className="primary-button button-link" href="/login?next=%2Fgigs%2Fnew">Log in</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="form-page">
      <form className="form-card wide-form" onSubmit={handleSubmit}>
        <p className="section-kicker">Create an opportunity</p>
        <h1 className="form-title">Post a gig</h1>
        <p className="form-intro">Share the details so another student can decide if it is right for them.</p>

        <div className="form-field">
          <label htmlFor="title">Title</label>
          <input id="title" required minLength={3} maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
        </div>

        <div className="form-field">
          <label htmlFor="description">Description</label>
          <textarea id="description" required minLength={10} value={description} onChange={(event) => setDescription(event.target.value)} rows={5} />
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="category">Category</label>
            <select id="category" value={category} onChange={(event) => setCategory(event.target.value as TaskCategory)}>
              {categories.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="reward">Reward (₹)</label>
            <input id="reward" type="number" min="0" step="0.01" required value={reward} onChange={(event) => setReward(event.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="deadline">Deadline</label>
            <input
              id="deadline"
              type="datetime-local"
              required
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="location">Location</label>
            <input id="location" required minLength={2} maxLength={200} value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Campus or online" />
          </div>
        </div>

        {error && <p className="form-message error-message" role="alert">{error}</p>}
        {createdTask && (
          <p className="form-message success-message" role="status">
            Gig posted successfully. <Link href={`/gigs/${createdTask.id}`}>View your gig</Link>
          </p>
        )}

        <div className="form-actions">
          <button className="primary-button" type="submit" disabled={submitting}>
            {submitting ? "Posting gig..." : "Post gig"}
          </button>
          <button className="secondary-button" type="button" onClick={() => router.push("/my-gigs")}>My gigs</button>
        </div>
      </form>
    </main>
  );
}
