import { useState } from 'react';
import { useAction } from '../hooks/useAction.js';
import { ErrorMessage } from './ErrorMessage.jsx';

const EMPTY = { name: '', owner: '', criticality: 'medium' };

// Used for both adding and editing. `onSave` is async and may throw an ApiError.
export function ServiceForm({ service = EMPTY, submitLabel, onSave, onCancel }) {
  const [values, setValues] = useState({
    name: service.name,
    owner: service.owner,
    criticality: service.criticality,
  });
  const { run, isPending, error } = useAction(onSave);

  const update = (event) => setValues({ ...values, [event.target.name]: event.target.value });

  function handleSubmit(event) {
    event.preventDefault();
    run(values);
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="form-row">
        <label>
          Name
          <input name="name" value={values.name} onChange={update} maxLength={100} required />
        </label>
        <label>
          Owner
          <input name="owner" value={values.owner} onChange={update} maxLength={100} required />
        </label>
        <label>
          Criticality
          <select name="criticality" value={values.criticality} onChange={update}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
        <button type="submit" className="button-primary" disabled={isPending}>
          {isPending ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
      <ErrorMessage error={error} />
    </form>
  );
}
