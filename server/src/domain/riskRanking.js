import { simulateOutage } from './impactEngine.js';

// Counts the OTHER services that are affected, not the one that failed.
export function countImpact(results, failedServiceId) {
  let down = 0;
  let degraded = 0;

  for (const [serviceId, { status }] of Object.entries(results)) {
    if (serviceId === failedServiceId) continue;
    if (status === 'down') down += 1;
    if (status === 'degraded') degraded += 1;
  }

  return { down, degraded };
}

/**
 * Simulates each service failing. The service that takes down the most others
 * comes first, then the most degraded, then by name so the order is stable.
 *
 * @returns {{ serviceId: string, name: string, down: number, degraded: number }[]}
 */
export function rankServices({ services, dependencies }) {
  const ranking = services.map(({ id, name }) => {
    const results = simulateOutage({ services, dependencies, failedServiceId: id });
    return { serviceId: id, name, ...countImpact(results, id) };
  });

  return ranking.sort(
    (a, b) => b.down - a.down || b.degraded - a.degraded || a.name.localeCompare(b.name),
  );
}
