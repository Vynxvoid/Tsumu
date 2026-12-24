import Link from "next/link";

export function NotFoundContent() {
  return (
    <div className="state-page container">
      <div className="state-page__body">
        <h1>Skill not found</h1>
        <p>
          This skill may not exist, or it is not publicly listed. The registry only exposes
          published and deprecated skills.
        </p>
        <div className="state-page__actions">
          <Link className="btn btn--primary" href="/explore">
            Explore public skills
          </Link>
          <Link className="text-link" href="/">
            Return home
          </Link>
        </div>
      </div>
    </div>
  );
}
