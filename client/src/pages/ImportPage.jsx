import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { ErrorMessage } from '../components/ErrorMessage.jsx';
import { ImportPreview } from '../components/ImportPreview.jsx';
import { useAction } from '../hooks/useAction.js';
// ?raw asks Vite for the file's text.
import sampleYaml from '../sample/docker-compose.yml?raw';

export function ImportPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const projectUrl = `/projects/${projectId}`;

  const [yaml, setYaml] = useState('');
  const [preview, setPreview] = useState(null);

  const check = useAction(async () => {
    setPreview(null);
    setPreview(await api.post(`${projectUrl}/import/preview`, { yaml }));
  });
  const save = useAction(async () => {
    await api.post(`${projectUrl}/import`, { yaml });
    navigate(projectUrl);
  });

  // A preview is only true for the text it was made from.
  function changeYaml(text) {
    setYaml(text);
    setPreview(null);
  }

  function handleSubmit(event) {
    event.preventDefault();
    check.run();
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
          <h1>Import docker-compose.yml</h1>
        </div>
      </div>

      <div className="two-columns">
        <form className="card" onSubmit={handleSubmit}>
          <div className="card-header">
            <h2>1. Paste your file</h2>
            <button
              type="button"
              disabled={check.isPending || save.isPending}
              onClick={() => changeYaml(sampleYaml)}
            >
              Load sample
            </button>
          </div>
          <p className="muted small">
            Up to 100 KB, 200 services and 1,000 links. Links are hard unless depends_on has “required:
            false”.
          </p>
          <textarea
            aria-label="docker-compose.yml"
            value={yaml}
            onChange={(event) => changeYaml(event.target.value)}
            disabled={check.isPending || save.isPending}
            placeholder={'services:\n  web:\n    depends_on:\n      - api'}
            spellCheck={false}
            rows={24}
            required
          />
          <ErrorMessage error={check.error} />
          <button
            type="submit"
            className="button-primary"
            disabled={check.isPending || save.isPending}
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
