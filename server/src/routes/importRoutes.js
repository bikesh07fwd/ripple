import express, { Router } from 'express';
import * as importController from '../controllers/importController.js';
import { validate } from '../middleware/validate.js';
import { detectSchema } from '../validation/detectSchemas.js';
import { importSchema } from '../validation/importSchemas.js';

export const importRoutes = Router();

// The YAML limit is 100 KB (see importService.js). Inside JSON, each new line
// and quote takes 2 characters instead of 1, so the body limit must be higher.
importRoutes.use(express.json({ limit: '300kb' }));

importRoutes.post('/detect', validate(detectSchema), importController.detect);
importRoutes.post('/preview', validate(importSchema), importController.preview);
importRoutes.post('/', validate(importSchema), importController.save);
