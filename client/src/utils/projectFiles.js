// Which files a scan reads. Used for folders and for GitHub repositories.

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

// Folders with downloaded, generated or test code.
const SKIPPED_FOLDERS = new Set(
  'node_modules venv env dist build target vendor coverage test tests __tests__ __pycache__'.split(' '),
);

export const MAX_DEPTH = 8;
export const MAX_FILE_SIZE = 300_000;

export const isManifest = (name) => MANIFESTS.has(name);
export const isCode = (name) => CODE.test(name);
export const isSkippedFolder = (name) => name.startsWith('.') || SKIPPED_FOLDERS.has(name);
