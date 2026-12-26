import { z } from 'zod';

// What the AI must return.
export const aiSummarySchema = z.object({
  overview: z.string().min(1),
  risks: z.array(z.object({ service: z.string(), problem: z.string() })),
  improvements: z.array(
    z.object({
      title: z.string(),
      detail: z.string(),
      services: z.array(z.string()).default([]),
    }),
  ),
});
