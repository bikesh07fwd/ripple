import express, { Router } from 'express';
import * as projectController from '../controllers/projectController.js';
import * as simulationController from '../controllers/simulationController.js';
import { loadProject } from '../middleware/loadProject.js';
import { validate } from '../middleware/validate.js';
import { createProjectSchema } from '../validation/projectSchemas.js';
import { dependencyRoutes } from './dependencyRoutes.js';
import { importRoutes } from './importRoutes.js';
import { serviceRoutes } from './serviceRoutes.js';

// requireAuth has already run (see app.js).
export const projectRoutes = Router();

// Everything under /:projectId needs a project that belongs to the user.
projectRoutes.use('/:projectId', loadProject);

// Must come before express.json() below, because import allows a larger body.
projectRoutes.use('/:projectId/import', importRoutes);

projectRoutes.use(express.json()); // default limit: 100 KB

projectRoutes.get('/', projectController.list);
projectRoutes.post('/', validate(createProjectSchema), projectController.create);
projectRoutes.get('/:projectId', projectController.get);
projectRoutes.delete('/:projectId', projectController.remove);
projectRoutes.get('/:projectId/risk-ranking', simulationController.getRiskRanking);
// POST, because it can start a new AI request, which costs money.
projectRoutes.post('/:projectId/summary', simulationController.createSummary);
projectRoutes.use('/:projectId/services', serviceRoutes);
projectRoutes.use('/:projectId/dependencies', dependencyRoutes);
