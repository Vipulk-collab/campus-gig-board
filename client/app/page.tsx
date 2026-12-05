"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import type { Task } from "@/lib/types";

const categories = ["All gigs", "TUTORING", "DESIGN", "CODING", "WRITING", "EVENT_HELP", "DELIVERY", "OTHER"];

function formatCategory(category: string) {
  return category.replaceAll("_", " ").toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
}

function formatDeadline(deadline: string) {
  if (!deadline) return "Flexible deadline";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(deadline));
}

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All gigs");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTasks() {
      try {
        const result = await apiFetch<Task[]>("/api/tasks?status=open");
        setTasks(result.data);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Failed to load gigs");
      } finally {
        setLoading(false);
      }
    }

    loadTasks();
  }, []);

  const filteredTasks = tasks.filter((task) => {
    const matchesCategory = category === "All gigs" || task.category === category;
    const searchText = `${task.title} ${task.description} ${task.location}`.toLowerCase();
    return matchesCategory && searchText.includes(query.toLowerCase());
  });

  return (
    <main>
      <section className="hero-section">
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-dot" /> Your campus, your community</p>
            <h1>Good work, <em>close to home.</em></h1>
            <p className="hero-description">Find small jobs, share what you know, and make campus life a little easier for everyone.</p>
            <div className="hero-stats">
              <span><strong>{tasks.length || "—"}</strong> open opportunities</span>
              <span className="stat-divider" />
              <span><strong>₹</strong> fair pay, always</span>
            </div>
          </div>
          <div className="hero-note" aria-hidden="true">
            <span className="note-line" />
            <p>Make an impact<br /><strong>between classes.</strong></p>
            <span className="note-arrow">↗</span>
          </div>
        </div>
      </section>

      <section className="board-section" aria-labelledby="gigs-heading">
        <div className="board-header">
          <div>
            <p className="section-kicker">The latest listings</p>
            <h2 id="gigs-heading">Find your next gig</h2>
          </div>
          <span className="result-count">{filteredTasks.length} {filteredTasks.length === 1 ? "result" : "results"}</span>
        </div>

        <div className="toolbar">
          <label className="search-box">
            <span className="search-icon" aria-hidden="true">⌕</span>
            <span className="sr-only">Search gigs</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by title, skill or place" />
          </label>
          <div className="category-list" aria-label="Filter by category">
            {categories.map((item) => (
              <button key={item} className={category === item ? "category-button selected" : "category-button"} onClick={() => setCategory(item)}>
                {formatCategory(item)}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="status-message error-message">{error}. Please check that the API is running.</div>}
        {loading && <div className="status-message">Loading the latest opportunities...</div>}
        {!loading && !error && filteredTasks.length === 0 && (
          <div className="empty-state"><span className="empty-mark">✦</span><h3>No gigs found yet</h3><p>Try another search, or be the first to post an opportunity.</p></div>
        )}

        <div className="gig-grid">
          {filteredTasks.map((task, index) => (
            <article className={`gig-card card-${index % 3}`} key={task.id}>
              <div className="card-topline"><span className="category-tag">{formatCategory(task.category)}</span><span className="card-index">0{index + 1}</span></div>
              <h3>{task.title}</h3>
              <p className="gig-description">{task.description}</p>
              <div className="gig-details"><span><span className="detail-symbol">₹</span>{task.reward}</span><span><span className="detail-symbol">⌖</span>{task.location}</span><span><span className="detail-symbol">◷</span>{formatDeadline(task.deadline)}</span></div>
              <Link className="view-button" href={`/gigs/${task.id}`}>View gig <span aria-hidden="true">↗</span></Link>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}