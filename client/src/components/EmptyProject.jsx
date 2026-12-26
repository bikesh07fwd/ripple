import { FileCode, PencilLine, ScanSearch } from 'lucide-react';
import { Link } from 'react-router-dom';

// Shown instead of the graph while a project has no services.
export function EmptyProject({ importUrl }) {
  return (
    <section className="empty-project">
      <h2>This project has no services yet</h2>
      <p className="muted">
        A service is one part of your app, such as the website, the API or the database. Tell Ripple
        which parts you have and which one needs which. Then you can see what breaks when one fails.
      </p>
      <ul className="options">
        <li className="option-main">
          <ScanSearch size={24} aria-hidden="true" />
          <h3>Scan a project</h3>
          <p className="muted">
            AI finds the services in a public GitHub repository or a folder on your computer.
          </p>
          <Link to={importUrl} className="button button-primary">
            Scan a project
          </Link>
        </li>
        <li>
          <FileCode size={24} aria-hidden="true" />
          <h3>Paste a compose file</h3>
          <p className="muted">Already have a docker-compose.yml? There is also a sample to try.</p>
          <Link to={importUrl} className="button">
            Paste a file
          </Link>
        </li>
        <li>
          <PencilLine size={24} aria-hidden="true" />
          <h3>Add them yourself</h3>
          <p className="muted">Works for any project. Add two or more services, then link them.</p>
          <a href="#services" className="button">
            Add a service
          </a>
        </li>
      </ul>
    </section>
  );
}
