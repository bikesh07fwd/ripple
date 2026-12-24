import { Router } from 'express';
import * as dependencyController from '../controllers/dependencyController.js';
import { validate } from '../middleware/validate.js';
import { createDependencySchema } from '../validation/dependencySchemas.js';

export const dependencyRoutes = Router();

dependencyRoutes.post('/', validate(createDependencySchema), dependencyController.create);
dependencyRoutes.delete('/:dependencyId', dependencyController.remove);
