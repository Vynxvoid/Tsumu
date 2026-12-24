import type { Metadata } from "next";
import { getEnv } from "./env";

export function getSiteOrigin(): string | undefined {
  const configured = getEnv().TSUMU_SITE_URL;
  if (!configured) return undefined;
  return new URL(configured).origin;
}

export function absoluteSiteUrl(path: string): string | undefined {
  const origin = getSiteOrigin();
  if (!origin) return undefined;
  return new URL(path, origin).toString();
}

export function getBaseMetadata(): Metadata {
  const origin = getSiteOrigin();
  return {
    ...(origin ? { metadataBase: new URL(origin) } : {}),
    title: {
      default: "Tsumu | Agent Skills registry",
      template: "%s | Tsumu",
    },
    description:
      "Discover Agent Skills from the Tsumu registry. Search public metadata, declared licenses, sources, and versions.",
    applicationName: "Tsumu",
    openGraph: {
      type: "website",
      siteName: "Tsumu",
      title: "Tsumu | Agent Skills registry",
      description:
        "Discover Agent Skills from the Tsumu registry. Search public metadata, declared licenses, sources, and versions.",
    },
  };
}

export function canonicalAlternates(path: string): Pick<Metadata, "alternates"> {
  const canonical = absoluteSiteUrl(path);
  return canonical ? { alternates: { canonical } } : {};
}
