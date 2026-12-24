export default function ExploreLoading() {
  return (
    <div className="explore-page" aria-busy="true" aria-live="polite">
      <div className="container">
        <p className="visually-hidden" role="status">
          Loading skills…
        </p>
        <div className="skeleton skeleton--heading" />
        <div className="skeleton skeleton--lead" />
        <div className="skeleton skeleton--search" />
        <div className="explore-layout">
          <aside className="explore-sidebar">
            <div className="filters-skeleton">
              <div className="skeleton skeleton--line skeleton--w40" />
              <div className="skeleton skeleton--line" />
              <div className="skeleton skeleton--line skeleton--w70" />
              <div className="skeleton skeleton--line" />
              <div className="skeleton skeleton--line skeleton--w60" />
              <div className="skeleton skeleton--input" />
              <div className="skeleton skeleton--input" />
              <div className="skeleton skeleton--button" />
            </div>
          </aside>
          <div className="explore-results">
            <div className="results-skeleton">
              {[0, 1, 2, 3].map((item) => (
                <div className="results-skeleton__row" key={item}>
                  <div className="skeleton skeleton--title" />
                  <div className="skeleton skeleton--line" />
                  <div className="skeleton skeleton--line skeleton--w70" />
                  <div className="skeleton skeleton--meta" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
