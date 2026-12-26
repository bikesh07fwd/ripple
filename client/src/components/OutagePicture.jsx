import { useEffect, useState } from 'react';
import { MiniGraph } from './MiniGraph.jsx';

const NAMES = ['web', 'gateway', 'auth', 'orders', 'payments', 'postgres', 'redis', 'rabbitmq'];
const SERVICES = NAMES.map((name) => ({ id: name, name }));
const LINKS = [
  ['web', 'gateway', 'hard'],
  ['gateway', 'auth', 'hard'],
  ['gateway', 'orders', 'hard'],
  ['auth', 'postgres', 'hard'],
  ['auth', 'redis', 'soft'],
  ['orders', 'payments', 'soft'],
  ['orders', 'rabbitmq', 'soft'],
  ['payments', 'postgres', 'hard'],
].map(([source, target, type]) => ({ id: `${source}-${target}`, source, target, type }));

// What the impact engine says for three outages. `hop` is the distance from the
// failure, so each step appears a little later.
const down = (hop) => ({ status: 'down', hop });
const degraded = (hop) => ({ status: 'degraded', hop });
const OUTAGES = [
  {
    postgres: down(0), auth: down(1), payments: down(1), gateway: down(2), orders: degraded(2), web: down(3),
  },
  { rabbitmq: down(0), orders: degraded(1), gateway: degraded(2), web: degraded(3) },
  { redis: down(0), auth: degraded(1), gateway: degraded(2), web: degraded(3) },
];

// The login page picture. It plays one outage after another.
export function OutagePicture() {
  const [step, setStep] = useState(1);
  useEffect(() => {
    const timer = setInterval(() => setStep((current) => current + 1), 2600);
    return () => clearInterval(timer);
  }, []);

  // Every second step shows the healthy system.
  const statuses = step % 2 === 1 ? OUTAGES[((step - 1) / 2) % OUTAGES.length] : {};
  return <MiniGraph services={SERVICES} dependencies={LINKS} statuses={statuses} label="A failure spreading through connected services" />;
}
