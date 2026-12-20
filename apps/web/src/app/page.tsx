import Link from "next/link";

export default function Home() {
  return (
    <main style={{ fontFamily: "ui-sans-serif, system-ui", padding: 24, maxWidth: 680 }}>
      <h1>Tsumu Registry</h1>
      <p>Phase 1 foundation and central skill registry API is running.</p>
      <ul>
        <li>
          <Link href="/docs">/docs</Link> (OpenAPI Reference)
        </li>
        <li>
          <a href="/api/openapi.json">/api/openapi.json</a>
        </li>
        <li>
          <a href="/api/health/live">/api/health/live</a>
        </li>
        <li>
          <a href="/api/health/ready">/api/health/ready</a>
        </li>
        <li>
          <a href="/api/v1/skills">/api/v1/skills</a>
        </li>
      </ul>
    </main>
  );
}
