// The only files Ripple opens. ".env" is left out on purpose: it holds secrets.
const WANTED_FILES = new Set([
  'package.json',
  'requirements.txt',
  'pyproject.toml',
  '.env.example',
  'docker-compose.yml',
  'docker-compose.yaml',
  'compose.yml',
  'compose.yaml',
]);

// Folders with downloaded or generated code. Folders starting with "." are skipped too.
const SKIPPED_FOLDERS = new Set(['node_modules', 'venv', 'env', 'dist', 'build', 'target', 'vendor']);
const MAX_DEPTH = 5;

/**
 * Reads the files we need from a folder that the user picked. This happens in
 * the browser, so the files are not uploaded.
 *
 * @param {FileSystemDirectoryHandle} directory from window.showDirectoryPicker()
 * @returns {Promise<{ folder: string, name: string, text: string }[]>}
 *   `folder` is relative to the picked folder: "" or "apps/web".
 */
export async function readProjectFolder(directory, folder = '', depth = 0) {
  const files = [];

  for await (const [name, handle] of directory.entries()) {
    if (handle.kind === 'file' && WANTED_FILES.has(name)) {
      const file = await handle.getFile();
      files.push({ folder, name, text: await file.text() });
    }

    const isSkipped = name.startsWith('.') || SKIPPED_FOLDERS.has(name);
    if (handle.kind === 'directory' && !isSkipped && depth < MAX_DEPTH) {
      const path = folder ? `${folder}/${name}` : name;
      files.push(...(await readProjectFolder(handle, path, depth + 1)));
    }
  }
  return files;
}
