import { ArrowLeft, FolderOpen } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '../api/client.js';
import { ErrorMessage } from '../components/ErrorMessage.jsx';
import { ImportPreview } from '../components/ImportPreview.jsx';
import { Loading } from '../components/Loading.jsx';
import { useProjects } from '../context/ProjectsContext.jsx';
import { useAction } from '../hooks/useAction.js';
import { collectClues } from '../utils/collectClues.js';
import { findComposeFile, toComposeText } from '../utils/composeText.js';
import { detectServices } from '../utils/detectServices.js';
import { readGithubRepo } from '../utils/readGithubRepo.js';
import { readProjectFolder } from '../utils/readProjectFolder.js';
// ?raw asks Vite for the file's text.
import sampleYaml from '../sample/docker-compose.yml?raw';

const EXAMPLE_REPOS = ['excalidraw/excalidraw', 'mckaywrigley/chatbot-ui', 'dubinc/dub'];

export function ImportPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { reloadProjects } = useProjects();
  const projectUrl = `/projects/${projectId}`;

  const [repoAddress, setRepoAddress] = useState('');
  const [yaml, setYaml] = useState('');
  const [preview, setPreview] = useState(null);
  const [scanMessage, setScanMessage] = useState(null);
  const [scanStage, setScanStage] = useState(''); // what a running scan does now

  const check = useAction(async (text) => {
    setPreview(null);
    setPreview(await api.post(`${projectUrl}/import/preview`, { yaml: text }));
  });
  const save = useAction(async () => {
    const added = await api.post(`${projectUrl}/import`, { yaml });
    toast.success(`${added.servicesAdded} services and ${added.dependenciesAdded} links imported`);
    reloadProjects();
    navigate(projectUrl);
  });

  const scanFolder = useAction(async () => {
    if (!window.showDirectoryPicker) {
      throw new Error('This browser cannot open a folder. Use Chrome or Edge on a computer.');
    }

    let folder;
    try {
      folder = await window.showDirectoryPicker();
    } catch (error) {
      if (error.name === 'AbortError') return; // the user closed the window
      throw error;
    }

    setScanStage(`Reading ${folder.name}…`);
    await showServices(folder.name, await readProjectFolder(folder));
  });

  const scanRepo = useAction(async () => {
    setScanStage('Reading the repository from GitHub…');
    const { name, files } = await readGithubRepo(repoAddress);
    await showServices(name, files);
  });

  // Fills in the text box with what a scan found, and checks it.
  async function showServices(name, files) {
    const found = await findServices(name, files);
    changeYaml(found.yaml);
    setScanMessage(found.message);
    await check.run(found.yaml);
  }

  // The cheapest way first: a compose file is free and exact. Then the AI. If the
  // AI cannot be used, simple rules still give a basic result.
  async function findServices(name, files) {
    const clues = collectClues(name, files);
    const compose = findComposeFile(files);
    // Without "build:", the file may only start databases for development. Then the
    // code tells us more, if there is any.
    if (compose && (/^\s*build:/m.test(compose.text) || !clues)) {
      return {
        yaml: compose.text,
        message: `Found ${compose.name} and used it as it is. Outside services, such as payments, are often not in this file.`,
      };
    }

    let found = { services: [] };
    let message = 'Found by AI from the names in your project.';
    if (clues) {
      setScanStage(`AI is working out the services of ${name}…`);
      try {
        found = await api.post(`${projectUrl}/import/detect`, clues);
      } catch (error) {
        found = detectServices(name, files);
        message = `${error.message}. Simple rules were used instead, so more may be missing.`;
      }
    }

    if (found.services.length === 0) throw new Error(`No services found in "${name}".`);
    return { yaml: toComposeText(found), message: `${message} Check the links before you save.` };
  }

  const isBusy =
    scanFolder.isPending || scanRepo.isPending || check.isPending || save.isPending;

  // A preview is only true for the text it was made from.
  function changeYaml(text) {
    setYaml(text);
    setPreview(null);
    setScanMessage(null);
  }

  function handleRepoSubmit(event) {
    event.preventDefault();
    scanRepo.run();
  }

  function handleSubmit(event) {
    event.preventDefault();
    check.run(yaml);
  }

  const hasNewItems =
    preview && [...preview.services, ...preview.dependencies].some(({ action }) => action === 'add');

  const isScanning = scanFolder.isPending || scanRepo.isPending;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link to={projectUrl} className="back-link">
            <ArrowLeft size={15} aria-hidden="true" /> Back to project
          </Link>
          <h1>Import services</h1>
        </div>
      </div>

      <section className="scan">
        <form onSubmit={handleRepoSubmit}>
          <label htmlFor="repo">Address of a public repository</label>
          <div className="scan-row">
            <input
              id="repo"
              value={repoAddress}
              onChange={(event) => setRepoAddress(event.target.value)}
              placeholder="https://github.com/owner/repo"
              required
            />
            <button type="submit" className="button-primary" disabled={isBusy}>
              {scanRepo.isPending ? 'Scanning…' : 'Scan repository'}
            </button>
          </div>
          <div className="examples">
            <span className="muted small">Try</span>
            {EXAMPLE_REPOS.map((repo) => (
              <button
                key={repo}
                type="button"
                className="chip"
                disabled={isBusy}
                onClick={() => setRepoAddress(repo)}
              >
                {repo}
              </button>
            ))}
          </div>
        </form>
        <div className="scan-folder">
          <p>Or scan a project on this computer. It is not uploaded.</p>
          <button type="button" disabled={isBusy} onClick={() => scanFolder.run()}>
            <FolderOpen size={16} aria-hidden="true" />
            {scanFolder.isPending ? 'Scanning…' : 'Choose a folder'}
          </button>
        </div>
        <ErrorMessage error={scanRepo.error ?? scanFolder.error} />
        <p className="muted small scan-note">
          Only names are sent to the AI (DeepInfra): folders, libraries, environment variables and
          web hosts. Code and the values of variables are not sent, and .env is never opened.
        </p>
      </section>

      <div className="import-columns">
        <section className="review">
          {scanMessage && (
            <p className="message message-info" role="status">
              {scanMessage}
            </p>
          )}
          {preview ? (
            <>
              <div className="review-bar">
                <p>
                  {hasNewItems
                    ? 'Check the map, then save it.'
                    : 'Everything in this file is already in the project. There is nothing to add.'}
                </p>
                {hasNewItems && (
                  <button
                    type="button"
                    className="button-primary"
                    disabled={save.isPending}
                    onClick={() => save.run()}
                  >
                    {save.isPending ? 'Importing…' : 'Import into project'}
                  </button>
                )}
              </div>
              <ErrorMessage error={save.error} />
              <ImportPreview preview={preview} />
            </>
          ) : (
            <div className="review-empty">
              {isScanning ? (
                <Loading text={scanStage} />
              ) : (
                <p className="muted">
                  The map of what will be imported shows here. Nothing is saved until you confirm.
                </p>
              )}
            </div>
          )}
        </section>

        <form className="editor" onSubmit={handleSubmit}>
          <div className="editor-bar">
            <h2>docker-compose.yml</h2>
            <button
              type="button"
              className="button-quiet"
              disabled={isBusy}
              onClick={() => changeYaml(sampleYaml)}
            >
              Load sample
            </button>
          </div>
          <textarea
            aria-label="docker-compose.yml"
            value={yaml}
            onChange={(event) => changeYaml(event.target.value)}
            disabled={isBusy}
            placeholder={'services:\n  web:\n    depends_on:\n      - api'}
            spellCheck={false}
            rows={18}
            required
          />
          <div className="editor-foot">
            <p className="muted small">
              Paste your own file, or edit what a scan found. Links are hard unless depends_on has
              “required: false”. Up to 100 KB, 200 services and 1,000 links.
            </p>
            <ErrorMessage error={check.error} />
            <button type="submit" disabled={isBusy}>
              {check.isPending ? 'Checking…' : 'Preview import'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
