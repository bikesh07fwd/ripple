// Files that describe an app or its services. ".env" is left out on purpose: it
// holds secrets.
const MANIFESTS = new Set([
  'package.json',
  'requirements.txt',
  'pyproject.toml',
  'go.mod',
  'pom.xml',
  'build.gradle',
  'Gemfile',
  'composer.json',
  'Cargo.toml',
  '.env.example',
  'docker-compose.yml',
  'docker-compose.yaml',
  'compose.yml',
  'compose.yaml',
]);
const CODE = /\.(js|jsx|ts|tsx|mjs|cjs|vue|svelte|py|go|java|kt|rb|php|rs|cs)$/;

// Folders with downloaded, generated or test code. Folders starting with "." are skipped too.
const SKIPPED_FOLDERS = new Set(
  'node_modules venv env dist build target vendor coverage test tests __tests__ __pycache__'.split(' '),
);
const MAX_DEPTH = 8;
const MAX_FILES = 2000;
const MAX_FILE_SIZE = 300_000;

/**
 * Reads the files we need from a folder that the user picked. This happens in
 * the browser, so the files are not uploaded.
 *
 * @param {FileSystemDirectoryHandle} directory from window.showDirectoryPicker()
 * @returns {Promise<{ folder: string, name: string, text: string }[]>}
 *   `folder` is relative to the picked folder: "" or "apps/web".
 */
export async function readProjectFolder(directory, folder = '', depth = 0, files = []) {
  for await (const [name, handle] of directory.entries()) {
    if (files.length >= MAX_FILES) break;

    if (handle.kind === 'file' && (MANIFESTS.has(name) || CODE.test(name))) {
      const file = await handle.getFile();
      if (file.size <= MAX_FILE_SIZE) files.push({ folder, name, text: await file.text() });
    }

    const isSkipped = name.startsWith('.') || SKIPPED_FOLDERS.has(name);
    if (handle.kind === 'directory' && !isSkipped && depth < MAX_DEPTH) {
      await readProjectFolder(handle, folder ? `${folder}/${name}` : name, depth + 1, files);
    }
  }
  return files;
}
