const author = {
  firstName: "Pasquale",
  lastName: "Favella",
  monogram: "PF",
  role: "Software engineer",
};
const githubOwner = "Pasquale-Favella";

export const siteConfig = {
  author: { ...author, name: `${author.firstName} ${author.lastName}` },
  defaultUrl: "https://pasquale-favella.github.io",
  language: "en",
  locale: "en_US",
  description: "Software engineer. Writing about building products, systems, and interfaces.",
  headline: {
    text: "Engineer for products, systems and",
    emphasis: "interfaces",
  },
  github: {
    owner: githubOwner,
    repo: "pasquale-favella.github.io",
    apiVersion: "2026-03-10",
  },
  featuredProject: {
    owner: githubOwner,
    repo: "watchtower",
    topicLimit: 3,
  },
  work: ["voxen", "chimera"],
  exploring: "Local-first AI, agent tooling and product systems.",
  keyboard: { commandMenu: "Mod+K", toggleTheme: "Alt+Shift+T", assistant: "Alt+Shift+A" },
  navigation: [
    { label: "Work", href: "/#work" },
    { label: "Writing", href: "/blog" },
  ],
  tools: [{ label: "Diff editor", href: "/diffeditor", keywords: ["diff", "compare", "text", "code", "changes"] }],
  contact: {
    linkedin: "https://it.linkedin.com/in/pasquale-favella-1a3682187",
    email: "paskfdev@gmail.com",
  },
  blog: {
    publicationLabel: "documentation",
    archivePageSize: 5,
    comments: {
      repoId: "R_kgDOIwHglw",
      category: "Blog",
      categoryId: "DIC_kwDOIwHgl84CTwhC",
    },
  },
  socialImage: { width: 1200, height: 630 },
} as const;
