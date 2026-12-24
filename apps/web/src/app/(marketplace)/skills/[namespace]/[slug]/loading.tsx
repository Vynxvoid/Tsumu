export default function SkillDetailLoading() {
  return (
    <div className="detail-page" aria-busy="true" aria-live="polite">
      <div className="container">
        <p className="visually-hidden" role="status">
          Loading skill…
        </p>
        <div className="skeleton skeleton--back" />
        <div className="detail-head">
          <div className="detail-head__main">
            <div className="skeleton skeleton--line skeleton--w30" />
            <div className="skeleton skeleton--display" />
            <div className="skeleton skeleton--lead" />
            <div className="skeleton skeleton--line skeleton--w70" />
          </div>
          <div className="detail-aside">
            <div className="skeleton skeleton--line skeleton--w40" />
            <div className="skeleton skeleton--line" />
            <div className="skeleton skeleton--line skeleton--w70" />
            <div className="skeleton skeleton--line" />
          </div>
        </div>
        <div className="detail-sections">
          {[0, 1, 2].map((section) => (
            <div className="detail-section" key={section}>
              <div className="skeleton skeleton--heading" />
              <div className="skeleton skeleton--line" />
              <div className="skeleton skeleton--line skeleton--w70" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
