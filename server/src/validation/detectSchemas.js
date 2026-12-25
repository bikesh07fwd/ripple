import { z } from 'zod';

// Every character costs money, so the clues have a size limit (about 5,000 tokens).
export const MAX_CLUE_CHARACTERS = 16_000;

const names = z.array(z.string().max(120));

export const detectSchema = z
  .object({
    project: z.string().min(1).max(100),
    parts: z
      .array(z.object({ path: z.string().max(200), libraries: names, env: names, hosts: names }))
      .min(1)
      .max(40),
  })
  .refine(
    (clues) => JSON.stringify(clues).length <= MAX_CLUE_CHARACTERS,
    'This project is too large to scan',
  );

// What the AI must return.
export const aiAnswerSchema = z.object({
  services: z.array(z.object({ name: z.string(), why: z.string().default('') })),
  dependencies: z.array(
    z.object({
      source: z.string(),
      target: z.string(),
      type: z.enum(['hard', 'soft']),
      why: z.string().default(''),
    }),
  ),
});
