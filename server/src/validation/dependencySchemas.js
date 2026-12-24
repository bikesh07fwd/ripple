import { z } from 'zod';

// Lowercase, so the same id written in two ways still counts as a self-link.
const objectId = z
  .string()
  .regex(/^[0-9a-f]{24}$/i, 'Must be a valid id')
  .toLowerCase();

export const createDependencySchema = z.object({
  source: objectId,
  target: objectId,
  type: z.enum(['hard', 'soft']),
});
