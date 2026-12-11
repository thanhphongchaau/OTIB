import { execFileSync } from 'node:child_process';
import { access, writeFile } from 'node:fs/promises';

await Promise.all([
  'index.html',
  'en/index.html',
  'admin/index.html',
  'admin/workspace.js',
  '_gufram/search-index.json',
  'wp-content/themes/gufram/static/css/style.css',
  'wp-content/themes/gufram/static/js/script.js',
].map((path) => access(new URL(`../public/${path}`, import.meta.url))));

let commit = process.env.VERCEL_GIT_COMMIT_SHA ?? null;
if (!commit) {
  try {
    commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    // The static site can also be built from a source archive.
  }
}
await writeFile(new URL('../public/_gufram/deployment.json', import.meta.url), JSON.stringify({ commit }) + '\n');
