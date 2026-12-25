import { Link } from 'react-router-dom';

// Shown instead of the graph while a project has no services.
export function EmptyProject({ importUrl }) {
  return (
    <section className="card empty-project">
      <h2>This project has no services yet</h2>
      <p className="muted">
        A service is one part of your app, such as the website, the API or the database. Tell Ripple
        which parts you have and which one needs which. Then you can see what breaks when one fails.
      </p>
      <ul className="options">
        <li>
          <h3>Scan a folder</h3>
          <p className="muted small">
            Ripple guesses the services of a project on your computer. You check the result first.
          </p>
          <Link to={importUrl} className="button button-primary">
            Scan a folder
          </Link>
        </li>
        <li>
          <h3>Paste a compose file</h3>
          <p className="muted small">
            Already have a docker-compose.yml? Paste it. There is also a sample to try.
          </p>
          <Link to={importUrl} className="button">
            Paste a file
          </Link>
        </li>
        <li>
          <h3>Add them yourself</h3>
          <p className="muted small">
            Works for any project. Add two or more services below, then link them.
          </p>
          <a href="#services" className="button">
            Add a service
          </a>
        </li>
      </ul>
    </section>
  );
}
