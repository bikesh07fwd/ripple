import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '../api/client.js';
import { useAction } from '../hooks/useAction.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { ErrorMessage } from './ErrorMessage.jsx';
import { ServiceForm } from './ServiceForm.jsx';
import { ServiceIcon } from './ServiceIcon.jsx';

// `onChange` reloads the project. It is called after every successful edit.
export function ServiceList({ projectUrl, services, onChange }) {
  const [editingId, setEditingId] = useState(null);

  async function addService(values) {
    await api.post(`${projectUrl}/services`, values);
    toast.success(`${values.name} added`);
    await onChange();
  }

  async function updateService(values) {
    await api.patch(`${projectUrl}/services/${editingId}`, values);
    setEditingId(null);
    await onChange();
  }

  const remove = useAction(async (service) => {
    await api.delete(`${projectUrl}/services/${service.id}`);
    toast.success(`${service.name} deleted`);
    await onChange();
  });

  return (
    <section id="services">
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
              <span className="row-icon">
                <ServiceIcon name={service.name} size={18} />
              </span>
              <span className="row-main">
                <strong>{service.name}</strong>
                <span className="muted small">
                  {service.owner} · {service.criticality} criticality
                </span>
              </span>
              <button
                type="button"
                className="button-icon"
                aria-label={`Edit ${service.name}`}
                onClick={() => setEditingId(service.id)}
              >
                <Pencil size={15} aria-hidden="true" />
              </button>
              <ConfirmDialog
                title={`Delete ${service.name}?`}
                description="All of its links are deleted too. This cannot be undone."
                confirmLabel="Delete service"
                onConfirm={() => remove.run(service)}
              >
                <button
                  type="button"
                  className="button-icon"
                  aria-label={`Delete ${service.name}`}
                  disabled={remove.isPending}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </ConfirmDialog>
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
