const author = {
  firstName: "Pasquale",
  lastName: "Favella",
  monogram: "PF",
  role: "Software engineer",
};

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
    owner: "Pasquale-Favella",
    repo: "pasquale-favella.github.io",
    apiVersion: "2026-03-10",
  },
  blog: {
    publicationLabel: "documentation",
    archivePageSize: 5,
    latestPostCount: 3,
  },
  socialImage: { width: 1200, height: 630 },
} as const;
