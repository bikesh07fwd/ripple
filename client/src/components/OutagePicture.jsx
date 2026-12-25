// A small drawing of an outage for the login page: the database fails, two
// services go down with it, and one only gets worse.
const BOXES = [
  { x: 10, y: 95, name: 'web', status: 'degraded' },
  { x: 150, y: 35, name: 'payments', status: 'down' },
  { x: 150, y: 155, name: 'orders', status: 'down' },
  { x: 300, y: 95, name: 'postgres', status: 'origin' },
];
const LABEL = { degraded: 'Degraded', down: 'Down', origin: 'Fails first' };

export function OutagePicture() {
  return (
    <svg className="picture" viewBox="0 0 420 250" aria-hidden="true">
      <circle className="picture-ring" cx="355" cy="121" r="70" />
      <circle className="picture-ring picture-ring-late" cx="355" cy="121" r="70" />
      <path className="picture-soft" d="M 120,121 C 135,121 135,61 150,61" />
      <path className="picture-soft" d="M 120,121 C 135,121 135,181 150,181" />
      <path className="picture-hard" d="M 260,61 C 280,61 280,121 300,121" />
      <path className="picture-hard" d="M 260,181 C 280,181 280,121 300,121" />
      {BOXES.map(({ x, y, name, status }) => (
        <g key={name} className={`picture-${status}`} transform={`translate(${x} ${y})`}>
          <rect width="110" height="52" rx="8" />
          <text x="12" y="22" className="picture-name">
            {name}
          </text>
          <text x="12" y="40" className="picture-status">
            {LABEL[status]}
          </text>
        </g>
      ))}
    </svg>
  );
}
