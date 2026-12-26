import { simulateOutage } from '../domain/impactEngine.js';
import { countImpact, rankServices } from '../domain/riskRanking.js';
import { Dependency } from '../models/Dependency.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';

// Loads a project as plain objects, because the engine knows nothing about MongoDB.
export async function loadGraph(projectId) {
  const [services, dependencies] = await Promise.all([
    Service.find({ project: projectId }),
    Dependency.find({ project: projectId }),
  ]);

  return {
    services: services.map(({ id, name, owner, criticality }) => ({ id, name, owner, criticality })),
    dependencies: dependencies.map(({ source, target, type }) => ({
      source: source.toString(),
      target: target.toString(),
      type,
    })),
  };
}

// Groups the down and degraded services by owner: who needs to be told?
function groupAffectedByOwner(services, results) {
  const namesByOwner = new Map();

  for (const { id, name, owner } of services) {
    if (results[id].status === 'ok') continue;
    if (!namesByOwner.has(owner)) namesByOwner.set(owner, []);
    namesByOwner.get(owner).push(name);
  }

  return [...namesByOwner]
    .map(([owner, serviceNames]) => ({ owner, services: serviceNames.sort() }))
    .sort((a, b) => a.owner.localeCompare(b.owner));
}

export async function simulateService(projectId, serviceId) {
  const { services, dependencies } = await loadGraph(projectId);

  if (!services.some((service) => service.id === serviceId)) {
    throw new AppError(404, 'SERVICE_NOT_FOUND', 'Service not found');
  }

  const results = simulateOutage({ services, dependencies, failedServiceId: serviceId });
  return {
    failedServiceId: serviceId,
    results,
    counts: countImpact(results, serviceId),
    affectedOwners: groupAffectedByOwner(services, results),
  };
}

export async function getRiskRanking(projectId) {
  return rankServices(await loadGraph(projectId));
}
