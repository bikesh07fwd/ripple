import { buildPrompt, cleanAnswer, INSTRUCTIONS } from '../domain/serviceDetection.js';
import { Service } from '../models/Service.js';
import { aiAnswerSchema } from '../validation/detectSchemas.js';
import { askAi } from './aiService.js';

// Names that an import file can have. A user may have typed others, such as "My API".
const IMPORTABLE_NAME = /^[a-zA-Z0-9._-]+$/;

// Finds the services of a project from the clues that the browser collected.
// Saves nothing in the project: the user checks the result and imports it.
export async function detectServices(userId, projectId, clues) {
  const existing = await Service.find({ project: projectId }).sort('name');
  const existingNames = existing
    .map((service) => service.name)
    .filter((name) => IMPORTABLE_NAME.test(name));

  return askAi({
    userId,
    instructions: INSTRUCTIONS,
    prompt: buildPrompt(clues, existingNames),
    schema: aiAnswerSchema,
    maxOutputTokens: 5000,
    clean: (answer) => cleanAnswer(answer, existingNames),
  });
}
