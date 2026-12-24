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
  throw new Error('Not implemented');
}
