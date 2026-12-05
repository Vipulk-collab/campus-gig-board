"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";

export default function Navbar() {
  const router = useRouter();
  const { user, loading, error, signOut } = useAuth();

  function handleSignOut() {
    signOut();
    router.push("/");
  }

  return (
    <nav className="site-nav">
      <div className="nav-inner">
        <Link href="/" className="brand" aria-label="Campus Gig Board home">
          <span className="brand-mark">CG</span>
          <span>Campus Gig Board</span>
        </Link>

        <div className="nav-links">
          {error && <span className="nav-auth-error" role="status">{error}</span>}
          <Link href="/" className="nav-link active">Browse gigs</Link>
          {user ? (
            <>
              <Link href="/my-gigs" className="nav-link">My gigs</Link>
              <Link href="/my-applications" className="nav-link">My applications</Link>
              <Link href="/gigs/new" className="post-link">Post a gig <span aria-hidden="true">+</span></Link>
              <span className="nav-user" title={user.email}>{user.name}</span>
              <button type="button" className="nav-button" onClick={handleSignOut}>Log out</button>
            </>
          ) : !loading ? (
            <>
              <Link href="/gigs/new" className="post-link">Post a gig <span aria-hidden="true">+</span></Link>
              <Link href="/login" className="login-link">Log in</Link>
            </>
          ) : null}
        </div>
      </div>
    </nav>
  );
}