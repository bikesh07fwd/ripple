import { getOwnedProject } from '../services/projectService.js';

// Runs before every /:projectId route, so one check protects all of them.
export async function loadProject(req, res, next) {
  req.project = await getOwnedProject(req.userId, req.params.projectId);
  next();
}
