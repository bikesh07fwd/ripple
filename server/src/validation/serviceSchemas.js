import { z } from 'zod';

export const createServiceSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  owner: z.string().trim().min(1, 'Owner is required').max(100),
  criticality: z.enum(['low', 'medium', 'high']),
});

// Every field is optional when editing, but at least one must be sent.
export const updateServiceSchema = createServiceSchema
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to change');
