import type { Metadata } from "next";
import Link from "next/link";
import type { PublicSkillListResponse } from "@tsumu/contracts";
import { searchPublicSkills } from "@/lib/registry";
import { canonicalAlternates, getSiteOrigin } from "@/lib/site";
import { GlyphArt } from "@/components/ui/glyph-art";
import { ConstellationGrid } from "@/components/ui/constellation-grid";
import { TextDecode } from "@/components/home/text-decode";
import { McpCommandBox } from "@/components/home/mcp-command-box";
import { NumberOdometer } from "@/components/home/number-odometer";
import styles from "@/components/home/home.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tsumu | Open-source Agent Skills Registry & Marketplace",
  description:
    "Discover reusable AI Agent Skills, inspect SKILL.md metadata, verify declared licenses, and trace upstream sources and pinned versions across MCP-compatible coding agents.",
  keywords: [
    "Agent Skills",
    "SKILL.md",
    "MCP",
    "AI coding agents",
    "Claude Code",
    "Cursor",
    "OpenCode",
    "Codex",
    "open-source skill registry",
    "Tsumu",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
    },
  },
  openGraph: {
    type: "website",
    siteName: "Tsumu",
    title: "Tsumu | Open-source Agent Skills Registry & Marketplace",
    description:
      "Search published Agent Skills metadata, inspect SKILL.md definitions, and trace upstream sources and versions.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Tsumu | Open-source Agent Skills Registry & Marketplace",
    description:
      "Search published Agent Skills metadata, inspect SKILL.md definitions, and trace upstream sources and versions.",
  },
  ...canonicalAlternates("/"),
};

async function getHomeSkills(): Promise<PublicSkillListResponse | null> {
  try {
    return await searchPublicSkills({ limit: 100 });
  } catch {
    return null;
  }
}

const HOW_TO_STEPS = [
  {
    num: "01",
    label: "discover",
    title: "Find and collect skills",
    body: "Explore the marketplace, discover skills for your workflow, and add them to your Tsumu library.",
  },
  {
    num: "02",
    label: "connect",
    title: "Connect your AI agents",
    body: "Connect Tsumu to your favourite MCP-compatible agents. One local MCP server gives them access to your shared skill library.",
  },
  {
    num: "03",
    label: "use",
    title: "Use skills across agents",
    body: "Let your agents discover and retrieve the skills they need. One library, multiple agents, no duplicate installations.",
  },
] as const;

const DIFF_ROWS = [
  { num: "01", kind: "del", text: "Skills scattered across repos, gists, and chat notes" },
  { num: "02", kind: "add", text: "One canonical namespace/slug record per skill" },
  { num: "03", kind: "del", text: "Mutable branch links with no provenance trail" },
  { num: "04", kind: "add", text: "Pinned commit SHAs stored apart from discovery URLs" },
  { num: "05", kind: "del", text: "Unverified or missing license assumptions" },
  { num: "06", kind: "add", text: "Declared licenses preserved verbatim, or marked undeclared" },
  { num: "07", kind: "del", text: "Proprietary skill formats or auto-executed scripts" },
  { num: "08", kind: "add", text: "Standard SKILL.md parsed safely as inert data" },
] as const;

export default async function HomePage() {
  const skills = await getHomeSkills();
  const skillCount = skills?.items.length ?? 0;
  const licenseCount = new Set(
    (skills?.items ?? [])
      .map((item) => item.license_declared?.trim())
      .filter((lic): lic is string => Boolean(lic)),
  ).size;
  const sourceCount = 3; // GitHub + skills.sh + community
  const mcpCount = 1;

  const origin = getSiteOrigin() ?? "http://localhost:3000";

  const homeJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        url: `${origin}/`,
        name: "Tsumu",
        alternateName: "Tsumu (積む)",
        description:
          "Open-source, local-first marketplace and central registry for reusable AI Agent Skills defined in SKILL.md.",
        inLanguage: "en",
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${origin}/explore?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${origin}/#software`,
        name: "Tsumu",
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Cross-platform",
        url: `${origin}/`,
        license: "https://www.apache.org/licenses/LICENSE-2.0",
        codeRepository: "https://github.com/Vynxvoid/Tsumu",
        description:
          "Central registry for discovering Agent Skills metadata, declared licenses, sources, and version provenance.",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
      {
        "@type": "ItemList",
        "@id": `${origin}/#metrics`,
        name: "Tsumu Agent Skills Registry Overview",
        description:
          "Key properties of the Tsumu open-source Agent Skills registry across desktop, tablet, and mobile.",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            item: {
              "@type": "PropertyValue",
              name: "Supported skill sources",
              value: sourceCount,
              description: "GitHub repositories, skills.sh listings, and community submissions.",
            },
          },
          {
            "@type": "ListItem",
            position: 2,
            item: {
              "@type": "PropertyValue",
              name: "Published skills",
              value: skillCount,
              description:
                skills === null
                  ? "Registry database currently offline; showing default value 0."
                  : "Number of published Agent Skills currently indexed in this registry.",
            },
          },
          {
            "@type": "ListItem",
            position: 3,
            item: {
              "@type": "PropertyValue",
              name: "Declared licenses",
              value: licenseCount,
              description:
                "Distinct declared license identifiers preserved verbatim from published skill frontmatter.",
            },
          },
          {
            "@type": "ListItem",
            position: 4,
            item: {
              "@type": "PropertyValue",
              name: "Unified MCP server access",
              value: mcpCount,
              description: "Designed for access across MCP-compatible coding agents.",
            },
          },
        ],
      },
      {
        "@type": "HowTo",
        "@id": `${origin}/#howto`,
        name: "How to use Tsumu",
        description: "Your skills. Every MCP-compatible agent. One place.",
        step: HOW_TO_STEPS.map((step, index) => ({
          "@type": "HowToStep",
          position: index + 1,
          name: step.title,
          text: step.body,
        })),
      },
    ],
  };

  return (
    <div className={styles.terminalPage}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd) }}
      />
      <section className={styles.hero} aria-labelledby="home-hero-title">
        <div className={styles.desktopBg}>
          <ConstellationGrid />
        </div>
        <div className={styles.mobileTide} aria-hidden="true">
          <span className={styles.tideLayer1} />
          <span className={styles.tideLayer2} />
          <span className={styles.tideLayer3} />
        </div>
        <div className={`container ${styles.heroInner}`}>
          <div className={styles.heroCopy}>
            <h1 id="home-hero-title" className={styles.heroTitle}>
              <TextDecode text="One registry for reusable Agent Skills." durationMs={1700} />
            </h1>
            <p className={styles.heroLede}>
              <TextDecode
                text="Search published metadata, inspect SKILL.md definitions, and trace upstream sources."
                durationMs={2200}
              />
            </p>
            <McpCommandBox />
            <form className={styles.searchForm} action="/explore" method="get" role="search">
              <label htmlFor="home-search-q" className={styles.searchLabel}>
                Search the registry
              </label>
              <div className={styles.searchControl}>
                <span className={styles.searchPrompt} aria-hidden="true">
                  $
                </span>
                <input
                  id="home-search-q"
                  name="q"
                  type="search"
                  placeholder="name, framework, or task"
                  maxLength={200}
                  autoComplete="off"
                  enterKeyHint="search"
                  className={styles.searchInput}
                />
                <button className={styles.primaryBtn} type="submit">
                  Search
                </button>
              </div>
            </form>
            <div className={styles.heroActions}>
              <Link className={styles.secondaryBtn} href="/explore">
                Explore skills
              </Link>
              <Link className={styles.secondaryBtn} href="/docs">
                Connect MCP
              </Link>
            </div>
          </div>

          <div className={styles.heroGlyph}>
            <GlyphArt
              variant="logo"
              ariaLabel="Interactive ASCII rendering of the Tsumu logo mark"
            />
          </div>
        </div>
      </section>

      <section
        className={`${styles.section} ${styles.sectionCompact}`}
        aria-labelledby="home-figures-title"
        itemScope
        itemType="https://schema.org/ItemList"
      >
        <div className="container">
          <div className={styles.figuresHead}>
            <h2 id="home-figures-title" className={styles.figuresTitle} itemProp="name">
              <TextDecode text="Small on purpose." durationMs={2000} playOnView />
            </h2>
            <p className={styles.figuresSub} itemProp="description">
              <TextDecode
                text="Everything your agents need, indexed with clear provenance."
                durationMs={2000}
                playOnView
              />
            </p>
          </div>

          <dl className={styles.figuresGrid} aria-label="Tsumu registry metrics">
            <div
              className={styles.figureCell}
              itemProp="itemListElement"
              itemScope
              itemType="https://schema.org/PropertyValue"
            >
              <dd className={`${styles.figureValue} ${styles.figureValueAccent}`} itemProp="value">
                <NumberOdometer value={sourceCount} durationMs={2000} />
              </dd>
              <dt className={styles.figureComment} itemProp="name">
                <TextDecode
                  text="# skill sources (GitHub, skills.sh, community)"
                  durationMs={2000}
                  playOnView
                />
              </dt>
            </div>

            <div
              className={styles.figureCell}
              itemProp="itemListElement"
              itemScope
              itemType="https://schema.org/PropertyValue"
            >
              <dd className={styles.figureValue} itemProp="value">
                <NumberOdometer value={skillCount} durationMs={2000} />
              </dd>
              <dt className={styles.figureComment} itemProp="name">
                <TextDecode
                  text={
                    skills === null ? "# published skills (registry offline)" : "# published skills"
                  }
                  durationMs={2000}
                  playOnView
                />
              </dt>
            </div>

            <div
              className={styles.figureCell}
              itemProp="itemListElement"
              itemScope
              itemType="https://schema.org/PropertyValue"
            >
              <dd className={styles.figureValue} itemProp="value">
                <NumberOdometer value={licenseCount} durationMs={2000} />
              </dd>
              <dt className={styles.figureComment} itemProp="name">
                <TextDecode text="# declared licenses" durationMs={2000} playOnView />
              </dt>
            </div>

            <div
              className={styles.figureCell}
              itemProp="itemListElement"
              itemScope
              itemType="https://schema.org/PropertyValue"
            >
              <dd className={styles.figureValue} itemProp="value">
                <NumberOdometer value={mcpCount} durationMs={2000} />
              </dd>
              <dt className={styles.figureComment} itemProp="name">
                <TextDecode text="# single mcp for all agents" durationMs={2000} playOnView />
              </dt>
            </div>
          </dl>
        </div>
      </section>

      <section
        className={`${styles.section} ${styles.howToSection}`}
        aria-labelledby="home-howto-title"
        itemScope
        itemType="https://schema.org/HowTo"
      >
        <div className={styles.desktopBg}>
          <ConstellationGrid />
        </div>
        <div className={styles.mobileMeshGlow} aria-hidden="true">
          <span className={styles.meshOrb1} />
          <span className={styles.meshOrb2} />
          <span className={styles.meshOrb3} />
        </div>
        <div className={`container ${styles.howToInner}`}>
          <div className={styles.sectionHead}>
            <div>
              <h2 id="home-howto-title" className={styles.sectionTitle} itemProp="name">
                <TextDecode text="How to use" durationMs={2000} playOnView />
              </h2>
              <p className={styles.sectionLead} itemProp="description">
                <TextDecode
                  text="# Your skills. Every MCP-compatible agent. One place."
                  durationMs={2000}
                  playOnView
                />
              </p>
            </div>
          </div>

          <ol className={styles.stepsList} aria-label="Steps to use Tsumu">
            {HOW_TO_STEPS.map((step) => (
              <li
                key={step.num}
                className={styles.stepRow}
                itemProp="step"
                itemScope
                itemType="https://schema.org/HowToStep"
              >
                <div className={styles.stepBadge} aria-hidden="true">
                  {step.num}
                </div>
                <div className={styles.stepContent}>
                  <span className={styles.stepStage}>{step.label}</span>
                  <h3 className={styles.stepTitle} itemProp="name">
                    <TextDecode text={step.title} durationMs={2000} playOnView />
                  </h3>
                  <p className={styles.stepBody} itemProp="text">
                    <TextDecode text={step.body} durationMs={2000} playOnView />
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        className={`${styles.section} ${styles.sectionCompact} ${styles.sectionLast}`}
        aria-labelledby="home-diff-title"
      >
        <div className="container">
          <div className={styles.sectionHead}>
            <div>
              <h2 id="home-diff-title" className={styles.sectionTitle}>
                <TextDecode text="Reference-first provenance" durationMs={2000} playOnView />
              </h2>
              <p className={styles.sectionLead}>
                <TextDecode
                  text="# Unified diff comparing scattered skill links with the Tsumu registry model."
                  durationMs={2000}
                  playOnView
                />
              </p>
            </div>
          </div>

          <div className={styles.diff} role="region" aria-label="Registry model comparison diff">
            <div className={styles.diffHeader}>
              <span>--- a/scattered-links</span>
              <span>+++ b/tsumu-registry</span>
            </div>
            <ol className={styles.diffLines}>
              {DIFF_ROWS.map((row) => (
                <li
                  key={row.num}
                  className={`${styles.diffLine} ${row.kind === "add" ? styles.diffAdd : styles.diffDel}`}
                >
                  <span className={styles.diffNum}>{row.num}</span>
                  <span className={styles.diffSign} aria-hidden="true">
                    {row.kind === "add" ? "+" : "-"}
                  </span>
                  <span className={styles.diffText}>
                    <TextDecode text={row.text} durationMs={2000} playOnView />
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
