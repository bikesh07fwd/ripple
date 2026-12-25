import { createHash } from 'node:crypto';
import { generateText, Output } from 'ai';
import { getAiModel } from '../config/aiModel.js';
import { buildPrompt, cleanAnswer, INSTRUCTIONS } from '../domain/serviceDetection.js';
import { ScanResult } from '../models/ScanResult.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { aiAnswerSchema } from '../validation/detectSchemas.js';

// The second limit protects the bill if somebody creates many accounts.
const DAILY_LIMIT_PER_USER = 20;
const DAILY_LIMIT_IN_TOTAL = 500;
// Names that an import file can have. A user may have typed others, such as "My API".
const IMPORTABLE_NAME = /^[a-zA-Z0-9._-]+$/;
const ONE_DAY = 24 * 60 * 60 * 1000;

async function checkDailyLimit(userId) {
  const today = { createdAt: { $gt: new Date(Date.now() - ONE_DAY) } };
  const [byUser, inTotal] = await Promise.all([
    ScanResult.countDocuments({ ...today, user: userId }),
    ScanResult.countDocuments(today),
  ]);
  if (byUser >= DAILY_LIMIT_PER_USER || inTotal >= DAILY_LIMIT_IN_TOTAL) {
    throw new AppError(429, 'SCAN_LIMIT', 'The daily limit for AI scans is reached');
  }
}

async function askAi(model, prompt) {
  try {
    const { output, usage } = await generateText({
      model,
      instructions: INSTRUCTIONS,
      prompt,
      output: Output.object({ schema: aiAnswerSchema }),
      temperature: 0,
      reasoning: 'none', // "thinking" tokens cost the most and are not needed here
      maxOutputTokens: 5000,
      maxRetries: 1,
      timeout: 45_000,
    });
    console.log(`AI scan: ${usage.inputTokens} tokens in, ${usage.outputTokens} out`);
    return output;
  } catch (error) {
    console.error('AI scan failed:', error.message);
    throw new AppError(503, 'AI_UNAVAILABLE', 'The AI did not give a usable answer');
  }
}

// Finds the services of a project from the clues that the browser collected.
// Saves nothing in the project: the user checks the result and imports it.
export async function detectServices(userId, projectId, clues) {
  const model = getAiModel();
  if (!model) throw new AppError(503, 'AI_NOT_CONFIGURED', 'AI scans are not set up on this server');

  const existing = await Service.find({ project: projectId }).sort('name');
  const existingNames = existing
    .map((service) => service.name)
    .filter((name) => IMPORTABLE_NAME.test(name));
  const prompt = buildPrompt(clues, existingNames);

  // The same question gets the saved answer. A change in the prompt is a new question.
  const inputHash = createHash('sha256').update(INSTRUCTIONS + prompt).digest('hex');
  const saved = await ScanResult.findOne({ inputHash, result: { $ne: null } });
  if (saved) return saved.result;

  await checkDailyLimit(userId);
  // Saved before the request, so failed requests count too: they also cost money.
  const scan = await ScanResult.create({ user: userId, inputHash });
  scan.result = cleanAnswer(await askAi(model, prompt), existingNames);
  await scan.save();
  return scan.result;
}
