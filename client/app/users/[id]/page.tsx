"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type PublicProfile = {
  id: number;
  name: string;
  bio: string | null;
  skills: string[];
  avgRating: number | string;
  totalReviews: number;
};

type PublicReview = {
  id: number;
  taskId: number;
  reviewerId: number;
  revieweeId: number;
  rating: number;
  comment: string | null;
  createdAt: string;
};

function isValidUserId(value: string) {
  if (!/^[1-9]\d*$/.test(value)) return false;
  return Number.isSafeInteger(Number(value));
}

function formatReviewDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(date);
}

export default function PublicUserProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [profileLoading, setProfileLoading] = useState(true);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [reviewsError, setReviewsError] = useState("");

  useEffect(() => {
    let active = true;

    if (!isValidUserId(id)) {
      void Promise.resolve().then(() => {
        if (!active) return;
        setProfileError("This profile address is invalid.");
        setProfileLoading(false);
        setReviewsLoading(false);
      });
      return () => {
        active = false;
      };
    }

    async function loadProfile() {
      try {
        const response = await apiFetch<PublicProfile>(`/api/users/${id}`);
        if (active) setProfile(response.data);
      } catch (error) {
        if (active) {
          setProfileError(error instanceof Error ? error.message : "Could not load this profile.");
        }
      } finally {
        if (active) setProfileLoading(false);
      }
    }

    async function loadReviews() {
      try {
        const response = await apiFetch<PublicReview[]>(`/api/users/${id}/reviews`);
        if (active) setReviews(response.data);
      } catch (error) {
        if (active) {
          setReviewsError(error instanceof Error ? error.message : "Could not load reviews.");
        }
      } finally {
        if (active) setReviewsLoading(false);
      }
    }

    void loadProfile();
    void loadReviews();

    return () => {
      active = false;
    };
  }, [id]);

  if (profileLoading) {
    return (
      <main className="profile-page">
        <p className="status-message" role="status">Loading profile...</p>
      </main>
    );
  }

  if (profileError || !profile) {
    return (
      <main className="profile-page">
        <Link className="back-link" href="/">← Back to gigs</Link>
        <div className="status-message error-message" role="alert">
          {profileError || "This profile could not be found."}
        </div>
      </main>
    );
  }

  const averageRating = Number(profile.avgRating);
  const hasRating = profile.totalReviews > 0 && Number.isFinite(averageRating);

  return (
    <main className="profile-page">
      <Link className="back-link" href="/">← Back to gigs</Link>

      <section className="profile-card" aria-labelledby="profile-name">
        <p className="section-kicker">Campus community member</p>
        <h1 id="profile-name" className="profile-name">{profile.name}</h1>
        <div className="profile-rating" aria-label="Profile rating">
          <strong>{hasRating ? `${averageRating.toFixed(1)} / 5` : "No rating yet"}</strong>
          <span>
            {profile.totalReviews} {profile.totalReviews === 1 ? "review" : "reviews"}
          </span>
        </div>

        <div className="profile-section">
          <h2>About</h2>
          <p className="profile-bio">{profile.bio?.trim() || "This student has not added a bio yet."}</p>
        </div>

        <div className="profile-section">
          <h2>Skills</h2>
          {profile.skills.length > 0 ? (
            <ul className="profile-skills">
              {profile.skills.map((skill, index) => (
                <li key={`${skill}-${index}`}>{skill}</li>
              ))}
            </ul>
          ) : (
            <p className="profile-muted">No skills listed yet.</p>
          )}
        </div>
      </section>

      <section className="profile-reviews" aria-labelledby="reviews-heading">
        <div className="profile-reviews-heading">
          <div>
            <p className="section-kicker">Community feedback</p>
            <h2 id="reviews-heading">Reviews</h2>
          </div>
          <span className="result-count">
            {profile.totalReviews} {profile.totalReviews === 1 ? "review" : "reviews"}
          </span>
        </div>

        {reviewsLoading ? (
          <p className="status-message" role="status">Loading reviews...</p>
        ) : reviewsError ? (
          <p className="status-message error-message" role="alert">{reviewsError}</p>
        ) : reviews.length === 0 ? (
          <div className="empty-state">
            <h3>No reviews yet</h3>
            <p>Reviews from completed gigs will appear here.</p>
          </div>
        ) : (
          <div className="profile-review-list">
            {reviews.map((review) => (
              <article className="profile-review-card" key={review.id}>
                <div className="profile-review-heading">
                  <div>
                    <strong className="review-rating">{review.rating} / 5</strong>
                    <span className="profile-muted"> · {formatReviewDate(review.createdAt)}</span>
                  </div>
                  <Link className="reviewer-link" href={`/users/${review.reviewerId}`}>
                    Reviewer #{review.reviewerId}
                  </Link>
                </div>
                <p className="profile-review-comment">
                  {review.comment?.trim() || "No written comment was provided."}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
