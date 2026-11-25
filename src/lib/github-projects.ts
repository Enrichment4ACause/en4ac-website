import type { Loader } from 'astro/loaders';
import { z } from 'astro/zod';

const org = 'Enrichment4ACause';
// The starter repo. Students fork it, so project repos are forks. Repos whose README still matches it exactly have nothing to show yet.
const templateRepo = 'en4ac-project-template';
// Repos that are not student projects.
const excluded = new Set(['.github', 'en4ac-website', templateRepo]);

const repoSchema = z.object({
  name: z.string(),
  description: z.string().nullable(),
  html_url: z.string(),
  default_branch: z.string(),
  pushed_at: z.string(),
  private: z.boolean(),
  archived: z.boolean(),
});
type Repo = z.infer<typeof repoSchema>;

export const projectSchema = z.object({
  title: z.string(),
  description: z.string(),
  repo: z.string(),
  updated: z.coerce.date(),
});

const headers: HeadersInit = {
  Accept: 'application/vnd.github+json',
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`GitHub request failed: ${response.status} ${url}`);
  return response;
}

const rawUrl = (repo: Repo, path: string) => `https://raw.githubusercontent.com/${org}/${repo.name}/${repo.default_branch}/${path}`;

async function readme(repo: Repo): Promise<string | undefined> {
  const response = await fetch(rawUrl(repo, 'README.md'));
  return response.ok ? response.text() : undefined;
}

// "en4ac-project-template-HRK-Hand_Raiser" -> "HRK Hand Raiser"
function titleFromRepo(name: string): string {
  return name
    .replace(/^en4ac-(project-template-)?/i, '')
    .split(/[-_]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// READMEs use repo-relative paths. Point links at GitHub, point images at raw files,
// and drop images that do not exist yet (the template ships a placeholder prototype photo).
async function absolutize(markdown: string, repo: Repo): Promise<string> {
  const isRelative = (path: string) => !/^([a-z]+:|#|\/)/i.test(path);
  const images = [...markdown.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g)];
  for (const [match, alt, path] of images) {
    if (!isRelative(path)) continue;
    const url = rawUrl(repo, path);
    const exists = (await fetch(url, { method: 'HEAD' })).ok;
    markdown = markdown.replace(match, exists ? `![${alt}](${url})` : '');
  }
  return markdown.replace(/(?<!!)\[([^\]]*)\]\(([^)\s]+)\)/g, (match, text: string, path: string) => {
    if (!isRelative(path)) return match;
    const kind = path.endsWith('/') ? 'tree' : 'blob';
    return `[${text}](${repo.html_url}/${kind}/${repo.default_branch}/${path})`;
  });
}

// Builds one project page per public repo in the club's GitHub org, from its README.
// Runs at build time, so a README change shows up on the next site deploy.
// Set GITHUB_TOKEN to avoid GitHub's anonymous rate limit on shared build machines.
export function githubProjects(): Loader {
  return {
    name: 'github-projects',
    load: async ({ store, parseData, renderMarkdown, logger }) => {
      const repos = z.array(repoSchema).parse(await (await fetchOk(`https://api.github.com/orgs/${org}/repos?type=public&per_page=100`)).json());
      const starter = repos.find((repo) => repo.name === templateRepo);
      const template = starter && (await readme(starter))?.trim();
      store.clear();
      for (const repo of repos) {
        if (repo.private || repo.archived || excluded.has(repo.name)) continue;
        const source = (await readme(repo))?.trim();
        if (!source || source === template) {
          logger.info(`Skipping ${repo.name}: README is missing or still the template`);
          continue;
        }
        const heading = source.match(/^#\s+(.+)$/m)?.[1]?.trim();
        const title = heading && heading !== 'Project Name' ? heading : titleFromRepo(repo.name);
        const body = await absolutize(source.replace(/^#\s+.+$/m, '').trim(), repo);
        const data = await parseData({
          id: repo.name,
          data: { title, description: repo.description || `${title}, a student project from Enrichment For A Cause.`, repo: repo.html_url, updated: repo.pushed_at },
        });
        store.set({ id: repo.name, data, body, rendered: await renderMarkdown(body) });
      }
    },
  };
}
