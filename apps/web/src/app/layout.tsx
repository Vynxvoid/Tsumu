export const metadata = {
  title: "Tsumu Registry",
  description: "Tsumu Phase 1 foundation and central Agent Skills registry",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
