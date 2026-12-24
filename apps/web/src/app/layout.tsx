import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { jetBrainsMono, plusJakartaSans } from "./fonts";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { getBaseMetadata } from "@/lib/site";

export const metadata: Metadata = getBaseMetadata();

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
