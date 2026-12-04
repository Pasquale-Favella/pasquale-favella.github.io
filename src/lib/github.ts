import "server-only";

import { retry } from "@octokit/plugin-retry";
import { Octokit } from "@octokit/rest";
import { fetch as nodeFetch } from "undici";
import { siteConfig } from "@/config/site";
import { env } from "@/env";

const GitHubClient = Octokit.plugin(retry);

// Use the Node HTTP client directly so every static build reads fresh GitHub data.
const fetchGitHub = (...[url, options]: Parameters<typeof nodeFetch>) => nodeFetch(url, {
  ...options,
  signal: options?.signal ?? AbortSignal.timeout(15_000),
});

export const github = new GitHubClient({
  userAgent: `${siteConfig.github.owner}/${siteConfig.github.repo}`,
  request: {
    fetch: fetchGitHub as unknown as typeof fetch,
    retries: 2,
  },
});

export function githubHeaders(accept = "application/vnd.github+json") {
  const id = env.NEXT_PUBLIC_GITHUB_CLIENTID;
  const secret = env.NEXT_PUBLIC_GITHUB_SECRET;

  return {
    accept,
    "x-github-api-version": siteConfig.github.apiVersion,
    ...(id && secret && { authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` }),
  };
}
