import { z } from 'zod';

// The text is not trimmed, so line numbers in YAML errors match what was pasted.
export const importSchema = z.object({
  yaml: z.string().refine((text) => text.trim() !== '', 'Paste a docker-compose.yml first'),
});
