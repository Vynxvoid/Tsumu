import Script from "next/script";

export const metadata = {
  title: "Tsumu API Docs",
  description: "OpenAPI 3.1 reference for the Tsumu Phase 1 Registry API.",
};

export default function DocsPage() {
  return (
    <>
      <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
      <main>
        <div id="swagger-ui" />
      </main>
      <Script
        src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"
        strategy="afterInteractive"
      />
      <Script id="swagger-ui-init" strategy="afterInteractive">
        {`
          window.addEventListener('load', function () {
            if (window.SwaggerUIBundle) {
              window.ui = window.SwaggerUIBundle({
                url: '/api/openapi.json',
                dom_id: '#swagger-ui'
              });
            }
          });
        `}
      </Script>
    </>
  );
}
