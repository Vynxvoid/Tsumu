export interface DocNavItem {
  id: string;
  label: string;
  href: string;
  external?: boolean;
}

export interface DocNavGroup {
  title: string;
  items: DocNavItem[];
}

export const DOC_NAV_GROUPS: DocNavGroup[] = [
  {
    title: "Documentation",
    items: [{ id: "overview", label: "Overview", href: "#overview" }],
  },
];

export const DOC_TOC_ITEMS = [{ id: "overview", label: "Overview" }] as const;
