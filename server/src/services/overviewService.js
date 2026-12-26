import { rankServices } from '../domain/riskRanking.js';
import { Dependency } from '../models/Dependency.js';
import { Project } from '../models/Project.js';
import { Service } from '../models/Service.js';

/**
 * All projects of a user, each with its graph and its riskiest service.
 * Used by the project cards, the sidebar and the search.
 */
export async function getOverview(userId) {
  const projects = await Project.find({ user: userId }).sort({ name: 1 });
  const inProjects = { project: { $in: projects.map((project) => project._id) } };
  // 3 queries in total, not 2 for every project.
  const [allServices, allLinks] = await Promise.all([
    Service.find(inProjects).sort({ name: 1 }),
    Dependency.find(inProjects),
  ]);

  return projects.map((project) => {
    const isInProject = (item) => item.project.equals(project._id);
    const services = allServices.filter(isInProject).map(({ id, name }) => ({ id, name }));
    const dependencies = allLinks.filter(isInProject).map(({ id, source, target, type }) => ({
      id,
      source: source.toString(),
      target: target.toString(),
      type,
    }));
    const [riskiest = null] = rankServices({ services, dependencies });
    return { id: project.id, name: project.name, services, dependencies, riskiest };
  });
}
