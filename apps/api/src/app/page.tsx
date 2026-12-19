export default function Home() {
  return (
    <main style={{ fontFamily: "ui-sans-serif, system-ui", padding: 24 }}>
      <h1>Tsumu Registry API</h1>
      <p>Phase 1 registry API is running.</p>
      <ul>
        <li>
          <a href="/docs">/docs</a> (OpenAPI UI)
        </li>
        <li>
          <a href="/health/live">/health/live</a>
        </li>
        <li>
          <a href="/health/ready">/health/ready</a>
        </li>
        <li>
          <a href="/v1/skills">/v1/skills</a>
        </li>
      </ul>
    </main>
  );
}
