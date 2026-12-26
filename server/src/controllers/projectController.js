import { getOverview } from '../services/overviewService.js';
import * as projectService from '../services/projectService.js';

export async function list(req, res) {
  res.json({ projects: await projectService.listProjects(req.userId) });
}

export async function overview(req, res) {
  res.json({ projects: await getOverview(req.userId) });
}

export async function create(req, res) {
  res.status(201).json({ project: await projectService.createProject(req.userId, req.body) });
}

export async function get(req, res) {
  res.json(await projectService.getProjectDetails(req.project));
}

export async function remove(req, res) {
  await projectService.deleteProject(req.project);
  res.status(204).end();
}
