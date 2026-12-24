"use client";

import Link from "next/link";

export default function MarketplaceError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="state-page container">
      <div className="state-page__body">
        <h1>Registry unavailable</h1>
        <p>
          We could not load skills from the registry. This is not an empty result. Check the
          connection and try again.
        </p>
        <div className="state-page__actions">
          <button className="btn btn--primary" type="button" onClick={() => reset()}>
            Try again
          </button>
          <Link className="text-link" href="/explore">
            Go to Explore
          </Link>
        </div>
      </div>
    </div>
  );
}
