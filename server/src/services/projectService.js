import { Dependency } from '../models/Dependency.js';
import { Project } from '../models/Project.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';

export function listProjects(userId) {
  return Project.find({ user: userId }).sort({ name: 1 });
}

export function createProject(userId, { name }) {
  return Project.create({ name, user: userId });
}

// Someone else's project gives the same 404 as a missing one,
// so we never reveal that it exists.
export async function getOwnedProject(userId, projectId) {
  const project = await Project.findOne({ _id: projectId, user: userId });

  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }
  return project;
}

// Everything the graph page needs, in one response.
export async function getProjectDetails(project) {
  const [services, dependencies] = await Promise.all([
    Service.find({ project: project._id }).sort({ name: 1 }),
    Dependency.find({ project: project._id }),
  ]);
  return { project, services, dependencies };
}

// The project goes last. If a step fails, it still exists and can be deleted again.
export async function deleteProject(project) {
  await Dependency.deleteMany({ project: project._id });
  await Service.deleteMany({ project: project._id });
  await Project.deleteOne({ _id: project._id });
}
