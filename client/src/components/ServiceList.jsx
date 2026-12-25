import { useState } from 'react';
import { api } from '../api/client.js';
import { useAction } from '../hooks/useAction.js';
import { ErrorMessage } from './ErrorMessage.jsx';
import { ServiceForm } from './ServiceForm.jsx';

// `onChange` reloads the project. It is called after every successful edit.
export function ServiceList({ projectUrl, services, onChange }) {
  const [editingId, setEditingId] = useState(null);

  async function addService(values) {
    await api.post(`${projectUrl}/services`, values);
    await onChange();
  }

  async function updateService(values) {
    await api.patch(`${projectUrl}/services/${editingId}`, values);
    setEditingId(null);
    await onChange();
  }

  const remove = useAction(async (service) => {
    if (!window.confirm(`Delete ${service.name} and all of its links?`)) return;
    await api.delete(`${projectUrl}/services/${service.id}`);
    await onChange();
  });

  return (
    <section className="card" id="services">
      <h2>Services</h2>
      <ErrorMessage error={remove.error} />
      <ul className="rows">
        {services.map((service) =>
          service.id === editingId ? (
            <li key={service.id}>
              <ServiceForm
                service={service}
                submitLabel="Save"
                onSave={updateService}
                onCancel={() => setEditingId(null)}
              />
            </li>
          ) : (
            <li key={service.id} className="row">
              <span className="row-main">
                <strong>{service.name}</strong>{' '}
                <span className="muted">
                  {service.owner} · {service.criticality} criticality
                </span>
              </span>
              <button
                type="button"
                aria-label={`Edit ${service.name}`}
                onClick={() => setEditingId(service.id)}
              >
                Edit
              </button>
              <button
                type="button"
                aria-label={`Delete ${service.name}`}
                className="button-danger"
                disabled={remove.isPending}
                onClick={() => remove.run(service)}
              >
                Delete
              </button>
            </li>
          ),
        )}
      </ul>
      <h3>Add a service</h3>
      {/* A new key after each add gives us an empty form again. */}
      <ServiceForm key={services.length} submitLabel="Add service" onSave={addService} />
    </section>
  );
}
