import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { ErrorMessage } from '../components/ErrorMessage.jsx';
import { ImportPreview } from '../components/ImportPreview.jsx';
import { useAction } from '../hooks/useAction.js';
import { collectClues } from '../utils/collectClues.js';
import { findComposeFile, toComposeText } from '../utils/composeText.js';
import { detectServices } from '../utils/detectServices.js';
import { readProjectFolder } from '../utils/readProjectFolder.js';
// ?raw asks Vite for the file's text.
import sampleYaml from '../sample/docker-compose.yml?raw';

export function ImportPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const projectUrl = `/projects/${projectId}`;

  const [yaml, setYaml] = useState('');
  const [preview, setPreview] = useState(null);
  const [scanMessage, setScanMessage] = useState(null);

  const check = useAction(async (text) => {
    setPreview(null);
    setPreview(await api.post(`${projectUrl}/import/preview`, { yaml: text }));
  });
  const save = useAction(async () => {
    await api.post(`${projectUrl}/import`, { yaml });
    navigate(projectUrl);
  });

  // Guesses the services from a folder, fills in the text box and checks it.
  const scan = useAction(async () => {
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

    const found = await findServices(folder.name, await readProjectFolder(folder));
    changeYaml(found.yaml);
    setScanMessage(found.message);
    await check.run(found.yaml);
  });

  // The cheapest way first: a compose file is free and exact. Then the AI. If the
  // AI cannot be used, simple rules still give a basic result.
  async function findServices(name, files) {
    const compose = findComposeFile(files);
    if (compose) {
      return { yaml: compose.text, message: `Found ${compose.name} and used it as it is.` };
    }

    const clues = collectClues(name, files);
    let found = { services: [] };
    let message = 'Found by AI from the names in your project.';
    if (clues) {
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

  const isBusy = scan.isPending || check.isPending || save.isPending;

  // A preview is only true for the text it was made from.
  function changeYaml(text) {
    setYaml(text);
    setPreview(null);
    setScanMessage(null);
  }

  function handleSubmit(event) {
    event.preventDefault();
    check.run(yaml);
  }

  const hasNewItems =
    preview && [...preview.services, ...preview.dependencies].some(({ action }) => action === 'add');

  return (
    <>
      <div className="page-header">
        <div>
          <Link to={projectUrl} className="small">
            ← Back to project
          </Link>
          <h1>Import services</h1>
        </div>
      </div>

      <section className="card scan">
        <div>
          <h2>Scan a project folder</h2>
          <p className="muted">
            Your browser reads the folder. Only names are sent to the AI (DeepInfra): folders,
            libraries, environment variables and web hosts. Your code and the values of your
            variables are not sent, and .env is never opened. Scan a second folder to link it to
            the first.
          </p>
        </div>
        <button
          type="button"
          className="button-primary"
          disabled={isBusy}
          onClick={() => scan.run()}
        >
          {scan.isPending ? 'Scanning…' : 'Choose a folder'}
        </button>
      </section>
      <ErrorMessage error={scan.error} />
      {scanMessage && (
        <p className="message message-info" role="status">
          {scanMessage}
        </p>
      )}

      <div className="two-columns">
        <form className="card" onSubmit={handleSubmit}>
          <div className="card-header">
            <h2>1. Your services</h2>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => changeYaml(sampleYaml)}
            >
              Load sample
            </button>
          </div>
          <p className="muted small">
            Paste a docker-compose.yml, or edit what the scan found. Up to 100 KB, 200 services and 1,000 links. Links are hard unless depends_on has “required:
            false”.
          </p>
          <textarea
            aria-label="docker-compose.yml"
            value={yaml}
            onChange={(event) => changeYaml(event.target.value)}
            disabled={isBusy}
            placeholder={'services:\n  web:\n    depends_on:\n      - api'}
            spellCheck={false}
            rows={24}
            required
          />
          <ErrorMessage error={check.error} />
          <button
            type="submit"
            className="button-primary"
            disabled={isBusy}
          >
            {check.isPending ? 'Checking…' : 'Preview import'}
          </button>
        </form>

        <section className="card">
          <h2>2. Check and save</h2>
          {!preview && (
            <p className="muted">The preview will show here. Nothing is saved until you confirm.</p>
          )}
          {preview && (
            <>
              <ImportPreview preview={preview} />
              <ErrorMessage error={save.error} />
              {hasNewItems ? (
                <button
                  type="button"
                  className="button-primary"
                  disabled={save.isPending}
                  onClick={() => save.run()}
                >
                  {save.isPending ? 'Importing…' : 'Import into project'}
                </button>
              ) : (
                <p>Everything in this file is already in the project. There is nothing to add.</p>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
