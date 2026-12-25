import { isCode, isManifest, isSkippedFolder, MAX_DEPTH, MAX_FILE_SIZE } from './projectFiles.js';

const MAX_FILES = 2000;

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

    if (handle.kind === 'file' && (isManifest(name) || isCode(name))) {
      const file = await handle.getFile();
      if (file.size <= MAX_FILE_SIZE) files.push({ folder, name, text: await file.text() });
    }

    if (handle.kind === 'directory' && !isSkippedFolder(name) && depth < MAX_DEPTH) {
      await readProjectFolder(handle, folder ? `${folder}/${name}` : name, depth + 1, files);
    }
  }
  return files;
}
