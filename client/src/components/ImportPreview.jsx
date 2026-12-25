const ACTION_LABEL = { add: '+ Add', skip: 'Already exists', conflict: '! Conflict' };

function ActionLabel({ action }) {
  return <span className={`action action-${action}`}>{ACTION_LABEL[action]}</span>;
}

// Shows what an import would do. `preview` comes from POST /import/preview.
export function ImportPreview({ preview }) {
  const { services, dependencies } = preview;
  const conflicts = dependencies.filter((link) => link.action === 'conflict');

  return (
    <>
      {conflicts.length > 0 && (
        <div className="message message-warning">
          <strong>
            {conflicts.length === 1
              ? '1 link has a different type in this project.'
              : `${conflicts.length} links have a different type in this project.`}
          </strong>{' '}
          The type in the project will be kept.
        </div>
      )}

      <h3>Services ({services.length})</h3>
      <ul className="rows">
        {services.map(({ name, action }) => (
          <li key={name} className="row">
            <span className="row-main">{name}</span>
            <ActionLabel action={action} />
          </li>
        ))}
      </ul>

      <h3>Dependencies ({dependencies.length})</h3>
      {dependencies.length === 0 && <p className="muted">This file has no depends_on entries.</p>}
      <ul className="rows">
        {dependencies.map(({ source, target, type, action, existingType }) => (
          <li key={`${source}>${target}`} className="row">
            <span className="row-main">
              {source} depends on {target} <span className="tag">{type}</span>
              {action === 'conflict' && (
                <span className="conflict-note">
                  The file says {type}, the project says {existingType}. Keeping {existingType}.
                </span>
              )}
            </span>
            <ActionLabel action={action} />
          </li>
        ))}
      </ul>
    </>
  );
}
