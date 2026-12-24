import { Router } from 'express';
import * as serviceController from '../controllers/serviceController.js';
import { validate } from '../middleware/validate.js';
import { createServiceSchema, updateServiceSchema } from '../validation/serviceSchemas.js';

export const serviceRoutes = Router();

serviceRoutes.post('/', validate(createServiceSchema), serviceController.create);
serviceRoutes.patch('/:serviceId', validate(updateServiceSchema), serviceController.update);
serviceRoutes.delete('/:serviceId', serviceController.remove);
