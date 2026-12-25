import { isCode, isManifest, isSkippedFolder, MAX_DEPTH, MAX_FILE_SIZE } from './projectFiles.js';

// Every file is one download, so we read fewer files than in a local folder.
const MAX_MANIFESTS = 100;
const MAX_CODE_FILES = 150;
// Files with these names often contain addresses and environment variables.
const LIKELY_NAME = /config|setting|env|client|api|service|server|index|main|app|db|database/i;

/**
 * Understands "https://github.com/owner/repo", "owner/repo", and a link to a
 * folder: "https://github.com/owner/repo/tree/main/apps/web".
 */
export function parseRepoUrl(text) {
  const [address] = text.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//, '').split(/[?#]/);
  const [owner = '', repoName = '', page, branch, ...path] = address.split('/').filter(Boolean);
  const repo = repoName.replace(/\.git$/, '');

  if (!/^[\w-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) {
    throw new Error('Enter a GitHub address such as https://github.com/owner/repo');
  }
  const isFolderLink = page === 'tree' && branch;
  // HEAD is Git's name for the newest commit of the default branch.
  return { owner, repo, branch: isFolderLink ? branch : 'HEAD', path: isFolderLink ? path.join('/') : '' };
}

async function listFiles({ owner, repo, branch }) {
  const response = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
  );
  if (response.status === 403 || response.status === 429) {
    throw new Error('GitHub allows about 60 scans per hour. Please try again later.');
  }
  if (!response.ok) {
    throw new Error(`GitHub did not find ${owner}/${repo}. Check the address. Private repositories do not work.`);
  }
  return (await response.json()).tree;
}

// Chooses the most useful files: the ones close to the top come first.
function chooseFiles(tree, rootPath) {
  const prefix = rootPath && `${rootPath}/`;
  const files = tree
    .filter(({ type, path, size }) => type === 'blob' && path.startsWith(prefix) && size <= MAX_FILE_SIZE)
    .map(({ path }) => {
      const folders = path.slice(prefix.length).split('/');
      const name = folders.pop();
      return { path, folders, name };
    })
    .filter(({ folders }) => folders.length <= MAX_DEPTH && !folders.some(isSkippedFolder))
    .sort((a, b) => a.folders.length - b.folders.length);

  const code = files.filter(({ name }) => isCode(name));
  const likelyFirst = [
    ...code.filter(({ name }) => LIKELY_NAME.test(name)),
    ...code.filter(({ name }) => !LIKELY_NAME.test(name)),
  ];
  return [
    ...files.filter(({ name }) => isManifest(name)).slice(0, MAX_MANIFESTS),
    ...likelyFirst.slice(0, MAX_CODE_FILES),
  ];
}

/**
 * Reads a public repository straight from GitHub, in the browser. Nothing is
 * cloned, and our own server is not involved.
 *
 * @returns {Promise<{ name: string, files: { folder, name, text }[] }>}
 *   `files` has the same shape as the result of readProjectFolder().
 */
export async function readGithubRepo(address) {
  const location = parseRepoUrl(address);
  const { owner, repo, branch, path: rootPath } = location;
  const chosen = chooseFiles(await listFiles(location), rootPath);

  const files = await Promise.all(
    chosen.map(async ({ path, folders, name }) => {
      const safePath = path.split('/').map(encodeURIComponent).join('/');
      const response = await fetch(
        `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${safePath}`,
      );
      if (!response.ok) throw new Error('GitHub did not send all files. Please try again.');
      return { folder: folders.join('/'), name, text: await response.text() };
    }),
  );
  return { name: rootPath.split('/').at(-1) || repo, files };
}
