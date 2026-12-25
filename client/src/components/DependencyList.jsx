import { useState } from 'react';
import { api } from '../api/client.js';
import { useAction } from '../hooks/useAction.js';
import { ErrorMessage } from './ErrorMessage.jsx';

const EMPTY = { source: '', target: '', type: 'hard' };

export function DependencyList({ projectUrl, services, dependencies, onChange }) {
  const [values, setValues] = useState(EMPTY);
  const nameById = new Map(services.map((service) => [service.id, service.name]));

  const add = useAction(async () => {
    await api.post(`${projectUrl}/dependencies`, values);
    setValues(EMPTY);
    await onChange();
  });
  const remove = useAction(async (id) => {
    await api.delete(`${projectUrl}/dependencies/${id}`);
    await onChange();
  });

  const update = (event) => setValues({ ...values, [event.target.name]: event.target.value });

  function handleSubmit(event) {
    event.preventDefault();
    add.run();
  }

  const serviceOptions = services.map(({ id, name }) => (
    <option key={id} value={id}>
      {name}
    </option>
  ));

  return (
    <section className="card">
      <h2>Dependencies</h2>
      <ErrorMessage error={remove.error} />
      {dependencies.length === 0 && <p className="muted">No dependencies yet.</p>}
      <ul className="rows">
        {dependencies.map(({ id, source, target, type }) => (
          <li key={id} className="row">
            <span className="row-main">
              <strong>{nameById.get(source)}</strong> depends on{' '}
              <strong>{nameById.get(target)}</strong> <span className="tag">{type}</span>
            </span>
            <button
              type="button"
              aria-label={`Remove link from ${nameById.get(source)} to ${nameById.get(target)}`}
              className="button-danger"
              disabled={remove.isPending}
              onClick={() => remove.run(id)}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <h3>Add a dependency</h3>
      <p className="muted small">
        Hard: the service cannot work without it. Soft: it still works, but worse.
      </p>
      <form onSubmit={handleSubmit}>
        <div className="form-row">
          <label>
            Service
            <select name="source" value={values.source} onChange={update} required>
              <option value="">Choose…</option>
              {serviceOptions}
            </select>
          </label>
          <label>
            Depends on
            <select name="target" value={values.target} onChange={update} required>
              <option value="">Choose…</option>
              {serviceOptions}
            </select>
          </label>
          <label>
            Type
            <select name="type" value={values.type} onChange={update}>
              <option value="hard">Hard</option>
              <option value="soft">Soft</option>
            </select>
          </label>
          <button type="submit" className="button-primary" disabled={add.isPending}>
            {add.isPending ? 'Saving…' : 'Add dependency'}
          </button>
        </div>
        <ErrorMessage error={add.error} />
      </form>
    </section>
  );
}
