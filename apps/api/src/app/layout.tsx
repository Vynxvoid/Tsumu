export const metadata = {
  title: "Tsumu Registry API",
  description: "Tsumu Phase 1 registry API",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
