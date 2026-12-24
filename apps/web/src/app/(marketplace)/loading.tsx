export default function MarketplaceLoading() {
  return (
    <div className="container state-loading" aria-busy="true" aria-live="polite">
      <p className="visually-hidden" role="status">
        Loading page…
      </p>
      <div className="skeleton skeleton--display" />
      <div className="skeleton skeleton--lead" />
      <div className="skeleton skeleton--search" />
      <div className="results-skeleton">
        {[0, 1, 2].map((item) => (
          <div className="results-skeleton__row" key={item}>
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--line" />
            <div className="skeleton skeleton--meta" />
          </div>
        ))}
      </div>
    </div>
  );
}
