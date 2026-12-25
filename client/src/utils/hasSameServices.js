// Is this simulation about the services we are showing? The answer is no when
// another tab has added or deleted a service since this page was loaded.
export function hasSameServices(services, simulation) {
  const simulatedIds = Object.keys(simulation.results);
  return (
    simulatedIds.length === services.length &&
    services.every((service) => simulatedIds.includes(service.id))
  );
}
