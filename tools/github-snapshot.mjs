// Bake Jared's public GitHub repos into the site: node tools/github-snapshot.mjs
//
// Writes js/github-snapshot.js (window.GitHubSnapshot), which js/ink-repos.js shows as work items
// before (and without) the live check it makes on each visit. Run it by hand whenever new repos
// should be in the baked list; the page's live check already picks up anything newer meanwhile.
//
// What it does:
//   1. asks the GitHub API for the user's public repos (unauthenticated: 60 requests an hour is plenty)
//   2. drops forks, archived repos, and every repo the hand-made grid already shows (read from 2014to2026.html, which carries all 15 tiles; index.html shows only the listed ones)
//      (js/ink-repos.js cleanRepos + gridRepoNames, the same rules the browser uses)
//   3. fetches each remaining repo's README from raw.githubusercontent.com and keeps its opening
//      lines (readmeExcerpt) for the pop-up's terminal slide
//   4. writes the result as a classic script, every non-ASCII character escaped
//      (test/site-files.test.js requires js/*.js to be pure ASCII)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { OWNER, cleanRepos, gridRepoNames, readmeExcerpt } = require('../js/ink-repos.js');
const headers = { 'User-Agent': 'site-snapshot', Accept: 'application/vnd.github+json' };

// 1-2.
const response = await fetch(`https://api.github.com/users/${OWNER}/repos?per_page=100&type=owner&sort=created`, { headers });
if (!response.ok) throw new Error(`GitHub said ${response.status}: ${await response.text()}`);
const exclude = gridRepoNames(fs.readFileSync(path.join(ROOT, '2014to2026.html'), 'utf8'));
const repos = cleanRepos(await response.json(), exclude);

// 3.
for (const repo of repos) {
    const readme = await fetch(`https://raw.githubusercontent.com/${OWNER}/${repo.name}/HEAD/README.md`, { headers });
    repo.readme = readme.ok ? readmeExcerpt(await readme.text()) : [];
}

// 4.
const json = JSON.stringify({ generated: new Date().toISOString().slice(0, 10), repos }, null, 4)
    .replace(/[^\x00-\x7f]/g, (char) => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));
const script = `/* Jared's public GitHub repos, baked in by tools/github-snapshot.mjs (generated; do not edit by hand).
 * js/ink-repos.js shows these as work items and adds anything newer from a live check. */
window.GitHubSnapshot = ${json};
`;
fs.writeFileSync(path.join(ROOT, 'js', 'github-snapshot.js'), script);
console.log(`${repos.length} repos: ${repos.map((repo) => repo.name).join(', ')}`);
