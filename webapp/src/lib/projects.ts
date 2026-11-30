import "server-only";

import { siteConfig } from "@/config/site";
import { github, githubHeaders } from "@/lib/github";

export async function getFeaturedProject() {
  const { owner, repo, topicLimit } = siteConfig.featuredProject;
  const { data } = await github.rest.repos.get({ owner, repo, headers: githubHeaders() });

  return {
    title: data.name.charAt(0).toUpperCase() + data.name.slice(1),
    url: data.html_url,
    description: data.description,
    topics: (data.topics ?? []).slice(0, topicLimit),
  };
}
