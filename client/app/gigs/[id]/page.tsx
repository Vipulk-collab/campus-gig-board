"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { ApiError, apiFetch } from "@/lib/api";
import type { Review, Task, User } from "@/lib/types";

type ReviewStatus = {
  key: string;
  review: Review | null;
  alreadyReviewed: boolean;
  error: string;
};

function formatCategory(category: string) {
  return category.replaceAll("_", " ").toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
}

export default function GigDetailPage() {
  const params = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const [task, setTask] = useState<Task | null>(null);
  const [message, setMessage] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [rating, setRating] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [reviewStatus, setReviewStatus] = useState<ReviewStatus | null>(null);
  const [ratingSummary, setRatingSummary] = useState<Pick<User, "avgRating" | "totalReviews"> | null>(null);
  const [refreshMessage, setRefreshMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function loadTask() {
      setLoading(true);
      setError("");
      try {
        const response = await apiFetch<Task>(`/api/tasks/${encodeURIComponent(params.id)}`);
        if (active) setTask(response.data);
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : "Could not load this gig");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadTask();
    return () => { active = false; };
  }, [params.id]);

  const revieweeId = task && user
    ? task.ownerId === user.id
      ? task.assignedTo
      : task.assignedTo === user.id
        ? task.ownerId
        : null
    : null;
  const canReview = Boolean(task && task.status === "completed" && revieweeId);
  const reviewKey = canReview && task && user && revieweeId
    ? `${task.id}:${user.id}:${revieweeId}`
    : null;
  const currentReviewStatus = reviewStatus?.key === reviewKey ? reviewStatus : null;
  const reviewCheckLoading = Boolean(reviewKey && !currentReviewStatus);
  const existingReview = currentReviewStatus?.review ?? null;
  const alreadyReviewed = currentReviewStatus?.alreadyReviewed ?? false;
  const reviewCheckError = currentReviewStatus?.error ?? "";

  useEffect(() => {
    let active = true;

    if (!canReview || !revieweeId || !task || !user || !reviewKey) {
      return () => {
        active = false;
      };
    }

    const taskId = task.id;
    const reviewerId = user.id;
    const targetUserId = revieweeId;
    const statusKey = reviewKey;

    async function checkExistingReview() {
      try {
        const response = await apiFetch<Review[]>(`/api/users/${targetUserId}/reviews`);
        const previousReview = response.data.find(
          (item) => item.taskId === taskId && item.reviewerId === reviewerId,
        );
        if (active) {
          setReviewStatus({
            key: statusKey,
            review: previousReview || null,
            alreadyReviewed: Boolean(previousReview),
            error: "",
          });
        }
      } catch (requestError) {
        if (active) {
          setReviewStatus({
            key: statusKey,
            review: null,
            alreadyReviewed: false,
            error: requestError instanceof Error
              ? requestError.message
              : "Could not check whether you already reviewed this gig.",
          });
        }
      }
    }

    void checkExistingReview();

    return () => {
      active = false;
    };
  }, [canReview, revieweeId, reviewKey, task, user]);

  async function handleApply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task) return;
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      await apiFetch(`/api/tasks/${task.id}/applications`, {
        method: "POST",
        body: JSON.stringify({ message: message.trim() || null }),
      });
      setApplied(true);
      setSuccess("Your application has been sent.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not send your application");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task || !revieweeId || !reviewKey || !canReview || submitting || alreadyReviewed) return;

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setError("Choose a rating from 1 to 5 stars.");
      return;
    }

    setError("");
    setSuccess("");
    setRefreshMessage("");
    setSubmitting(true);

    try {
      const response = await apiFetch<Review>(`/api/tasks/${task.id}/reviews`, {
        method: "POST",
        body: JSON.stringify({
          rating,
          ...(reviewComment.trim() ? { comment: reviewComment.trim() } : {}),
        }),
      });

      setReviewStatus({
        key: reviewKey,
        review: response.data,
        alreadyReviewed: true,
        error: "",
      });
      setSuccess("Your review has been submitted.");

      try {
        const [profileResponse, reviewsResponse] = await Promise.all([
          apiFetch<User>(`/api/users/${revieweeId}`),
          apiFetch<Review[]>(`/api/users/${revieweeId}/reviews`),
        ]);
        const updatedReview = reviewsResponse.data.find(
          (item) => item.taskId === task.id && item.reviewerId === user?.id,
        );
        if (updatedReview) {
          setReviewStatus({
            key: reviewKey,
            review: updatedReview,
            alreadyReviewed: true,
            error: "",
          });
        }
        setRatingSummary({
          avgRating: profileResponse.data.avgRating,
          totalReviews: profileResponse.data.totalReviews,
        });
      } catch {
        setRefreshMessage("Your review was saved, but updated profile ratings could not be refreshed.");
      }
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 409) {
        setReviewStatus({
          key: reviewKey,
          review: null,
          alreadyReviewed: true,
          error: "",
        });
        setError("You have already reviewed this gig.");
      } else {
        setError(requestError instanceof Error ? requestError.message : "Could not submit your review.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || authLoading) {
    return <main className="detail-page"><p className="status-message">Loading gig details...</p></main>;
  }

  if (!task) {
    return <main className="detail-page"><div className="status-message error-message">{error || "Gig not found"} <Link href="/">Browse gigs</Link></div></main>;
  }

  const canApply = user && user.id !== task.ownerId && task.status === "open" && !applied;

  return (
    <main className="detail-page">
      <Link className="back-link" href="/">← Back to gigs</Link>
      <article className="detail-card">
        <div className="card-topline">
          <span className="category-tag">{formatCategory(task.category)}</span>
          <span className={`status-pill status-${task.status}`}>{task.status.replaceAll("_", " ")}</span>
        </div>
        <h1 className="detail-title">{task.title}</h1>
        <p className="detail-description">{task.description}</p>
        <div className="detail-facts">
          <span><strong>Reward</strong> ₹{task.reward}</span>
          <span><strong>Location</strong> {task.location}</span>
          <span><strong>Deadline</strong> {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(task.deadline))}</span>
        </div>

        {error && <p className="form-message error-message" role="alert">{error}</p>}
        {success && <p className="form-message success-message" role="status">{success}</p>}

        {canApply ? (
          <form className="apply-form" onSubmit={handleApply}>
            <h2>Interested in this gig?</h2>
            <div className="form-field">
              <label htmlFor="application-message">Message to the task owner <span className="field-hint">(optional)</span></label>
              <textarea id="application-message" maxLength={2000} rows={4} value={message} onChange={(event) => setMessage(event.target.value)} />
            </div>
            <button type="submit" className="primary-button" disabled={submitting}>
              {submitting ? "Sending application..." : "Apply for this gig"}
            </button>
          </form>
        ) : !user ? (
          <p className="inline-notice"><Link href={`/login?next=${encodeURIComponent(`/gigs/${task.id}`)}`}>Log in</Link> to apply for this gig.</p>
        ) : task.ownerId === user.id ? (
          <p className="inline-notice">This is your gig. <Link href="/my-gigs">Manage it in My gigs</Link>.</p>
        ) : applied ? (
          <p className="inline-notice">You have already applied. Check <Link href="/my-applications">My applications</Link> for updates.</p>
        ) : (
          <p className="inline-notice">Applications are closed for this gig.</p>
        )}

        {canReview && revieweeId && (
          <section className="gig-review-section" id="review" aria-labelledby="gig-review-heading">
            <h2 id="gig-review-heading">Review this completed gig</h2>
            <p className="profile-muted">
              Your review will be shared with the other participant.{" "}
              <Link className="reviewer-link" href={`/users/${revieweeId}`}>View their profile</Link>
            </p>

            {reviewCheckLoading ? (
              <p className="status-message" role="status">Checking review status...</p>
            ) : alreadyReviewed ? (
              <div className="form-message success-message" role="status">
                {existingReview
                  ? `You have already reviewed this gig (${existingReview.rating} / 5).`
                  : "You have already reviewed this gig."}
                {ratingSummary && (
                  <span className="refreshed-rating">
                    {" "}Profile rating updated: {Number(ratingSummary.avgRating).toFixed(1)} / 5 from {ratingSummary.totalReviews} reviews.
                  </span>
                )}
              </div>
            ) : reviewCheckError ? (
              <p className="form-message error-message" role="alert">
                {reviewCheckError} Refresh the page to try again before submitting.
              </p>
            ) : (
              <form className="apply-form review-form" onSubmit={handleReview}>
                <fieldset className="rating-fieldset" disabled={submitting}>
                  <legend>Rating</legend>
                  <div className="star-picker" role="radiogroup" aria-label="Rating from 1 to 5 stars">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={rating === value}
                        aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
                        className={value <= rating ? "star-button selected" : "star-button"}
                        onClick={() => {
                          setRating(value);
                          setError("");
                        }}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="form-field">
                  <label htmlFor="review-comment">Comment <span className="field-hint">(optional)</span></label>
                  <textarea
                    id="review-comment"
                    maxLength={2000}
                    rows={4}
                    value={reviewComment}
                    onChange={(event) => setReviewComment(event.target.value)}
                  />
                </div>
                {error && <p className="form-message error-message" role="alert">{error}</p>}
                {success && <p className="form-message success-message" role="status">{success}</p>}
                <button className="primary-button" type="submit" disabled={submitting || reviewCheckLoading}>
                  {submitting ? "Submitting review..." : "Submit review"}
                </button>
              </form>
            )}
            {refreshMessage && <p className="form-message error-message" role="status">{refreshMessage}</p>}
          </section>
        )}
      </article>
    </main>
  );
}
