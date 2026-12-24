import { Router } from 'express';
import * as projectController from '../controllers/projectController.js';
import { loadProject } from '../middleware/loadProject.js';
import { validate } from '../middleware/validate.js';
import { createProjectSchema } from '../validation/projectSchemas.js';
import { dependencyRoutes } from './dependencyRoutes.js';
import { serviceRoutes } from './serviceRoutes.js';

// requireAuth has already run (see app.js).
export const projectRoutes = Router();

projectRoutes.get('/', projectController.list);
projectRoutes.post('/', validate(createProjectSchema), projectController.create);

// Everything below needs a project that belongs to the user.
projectRoutes.use('/:projectId', loadProject);
projectRoutes.get('/:projectId', projectController.get);
projectRoutes.delete('/:projectId', projectController.remove);
projectRoutes.use('/:projectId/services', serviceRoutes);
projectRoutes.use('/:projectId/dependencies', dependencyRoutes);
