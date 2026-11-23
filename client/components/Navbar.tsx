"use client";

import Link from "next/link";

export default function Navbar() {
  return (
    <nav className="site-nav">
      <div className="nav-inner">
        <Link href="/" className="brand" aria-label="Campus Gig Board home">
          <span className="brand-mark">CG</span>
          <span>Campus Gig Board</span>
        </Link>

        <div className="nav-links">
          <Link href="/" className="nav-link active">Browse gigs</Link>
          <Link href="/gigs/new" className="post-link">Post a gig <span aria-hidden="true">+</span></Link>
          <Link href="/login" className="login-link">Log in</Link>
        </div>
      </div>
    </nav>
  );
}