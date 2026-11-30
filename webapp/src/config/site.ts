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
  exploring: "Local-first AI, agent tooling and product systems.",
  keyboard: { toggleTheme: "Alt+Shift+T" },
  blog: {
    publicationLabel: "documentation",
    archivePageSize: 5,
  },
  socialImage: { width: 1200, height: 630 },
} as const;
