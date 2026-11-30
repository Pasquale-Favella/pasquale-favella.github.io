import "server-only";

import { siteConfig } from "@/config/site";
import { github, githubHeaders } from "@/lib/github";

async function getProject(owner: string, repo: string, topicLimit = 3) {
  const { data } = await github.rest.repos.get({ owner, repo, headers: githubHeaders() });

  return {
    title: data.name.charAt(0).toUpperCase() + data.name.slice(1),
    url: data.html_url,
    description: data.description,
    topics: (data.topics ?? []).slice(0, topicLimit),
  };
}

export type RepositoryProject = Awaited<ReturnType<typeof getProject>>;

export async function getLandingProjects() {
  const { owner, repo, topicLimit } = siteConfig.featuredProject;
  const [featured, work, lab] = await Promise.all([
    getProject(owner, repo, topicLimit),
    Promise.all(siteConfig.work.map((name) => getProject(siteConfig.github.owner, name))),
    Promise.all(siteConfig.lab.map((name) => getProject(siteConfig.github.owner, name))),
  ]);

  return { featured, work, lab };
}
