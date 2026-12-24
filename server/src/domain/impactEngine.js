// Higher number = worse. Used to check whether a status got worse.
const SEVERITY = { ok: 0, degraded: 1, down: 2 };

/**
 * The 4 impact rules. Given the status of a dependency and the type of link
 * to it, returns the status that the dependent service should have.
 */
function getImpact(dependencyStatus, linkType) {
  if (dependencyStatus === 'down' && linkType === 'hard') return 'down';
  if (dependencyStatus === 'down' && linkType === 'soft') return 'degraded';
  if (dependencyStatus === 'degraded' && linkType === 'hard') return 'degraded';
  return 'ok'; // degraded + soft: unaffected
}

/**
 * Groups links by target, so we can quickly find who depends on a service.
 * Links to or from a service that does not exist are left out.
 */
function groupLinksByTarget(services, dependencies) {
  const linksByTarget = new Map(services.map((service) => [service.id, []]));

  for (const link of dependencies) {
    if (linksByTarget.has(link.source) && linksByTarget.has(link.target)) {
      linksByTarget.get(link.target).push(link);
    }
  }

  return linksByTarget;
}

/**
 * Simulates one service failing and works out how every service is affected.
 *
 * Link direction: `source` DEPENDS ON `target`,
 * so a failure travels from target to source.
 *
 * @param {object} input
 * @param {{ id: string }[]} input.services
 * @param {{ source: string, target: string, type: 'hard' | 'soft' }[]} input.dependencies
 * @param {string} input.failedServiceId
 *
 * @returns {Record<string, { status: 'ok' | 'degraded' | 'down', path: string[] }>}
 *   One entry per service, keyed by service id.
 *   `path` runs from the failed service to this one, both included.
 *   It is [] for an "ok" service and [failedServiceId] for the failed service.
 *
 * @throws {Error} "Unknown service: <id>" if failedServiceId is not in services.
 */
export function simulateOutage({ services, dependencies, failedServiceId }) {
  const linksByTarget = groupLinksByTarget(services, dependencies);

  if (!linksByTarget.has(failedServiceId)) {
    throw new Error(`Unknown service: ${failedServiceId}`);
  }

  // Everything starts "ok", except the service that failed.
  const results = new Map(services.map((service) => [service.id, { status: 'ok', path: [] }]));
  results.set(failedServiceId, { status: 'down', path: [failedServiceId] });

  // Services whose status got worse, so their dependents must be checked.
  const queue = [failedServiceId];

  while (queue.length > 0) {
    const currentId = queue.shift();
    const current = results.get(currentId);

    for (const link of linksByTarget.get(currentId)) {
      const dependentId = link.source;
      const newStatus = getImpact(current.status, link.type);
      const oldStatus = results.get(dependentId).status;

      // Only act when the status gets worse. This is also what stops cycles.
      if (SEVERITY[newStatus] > SEVERITY[oldStatus]) {
        results.set(dependentId, { status: newStatus, path: [...current.path, dependentId] });
        queue.push(dependentId);
      }
    }
  }

  return Object.fromEntries(results);
}
