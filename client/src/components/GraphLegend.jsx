import { ShieldAlert } from 'lucide-react';

export function GraphLegend() {
  return (
    <ul className="legend" aria-label="Legend">
      <li>An arrow points to the service that is needed</li>
      <li>
        <span className="line line-hard" /> Hard link
      </li>
      <li>
        <span className="line line-soft" /> Soft link
      </li>
      <li>
        <span className="line line-failure" /> Spread the failure
      </li>
      <li>
        <ShieldAlert size={13} aria-hidden="true" /> High criticality
      </li>
    </ul>
  );
}
