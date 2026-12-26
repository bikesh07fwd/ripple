import { createHash } from 'node:crypto';
import { generateText, Output } from 'ai';
import { getAiModel } from '../config/aiModel.js';
import { AiAnswer } from '../models/AiAnswer.js';
import { AppError } from '../utils/AppError.js';

// The second limit protects the bill if somebody creates many accounts.
const DAILY_LIMIT_PER_USER = 20;
const DAILY_LIMIT_IN_TOTAL = 500;
const ONE_DAY = 24 * 60 * 60 * 1000;

async function checkDailyLimit(userId) {
  const today = { createdAt: { $gt: new Date(Date.now() - ONE_DAY) } };
  const [byUser, inTotal] = await Promise.all([
    AiAnswer.countDocuments({ ...today, user: userId }),
    AiAnswer.countDocuments(today),
  ]);
  if (byUser >= DAILY_LIMIT_PER_USER || inTotal >= DAILY_LIMIT_IN_TOTAL) {
    throw new AppError(429, 'AI_LIMIT', 'The daily limit for AI requests is reached');
  }
}

async function sendRequest({ model, instructions, prompt, schema, maxOutputTokens }) {
  try {
    const { output, usage } = await generateText({
      model,
      instructions,
      prompt,
      output: Output.object({ schema }),
      temperature: 0,
      reasoning: 'none', // "thinking" tokens cost the most and are not needed here
      maxOutputTokens,
      maxRetries: 1,
      timeout: 45_000,
    });
    console.log(`AI request: ${usage.inputTokens} tokens in, ${usage.outputTokens} out`);
    return output;
  } catch (error) {
    console.error('AI request failed:', error.message);
    throw new AppError(503, 'AI_UNAVAILABLE', 'The AI did not give a usable answer');
  }
}

/**
 * Asks the AI, and returns `clean(answer)`.
 *
 * The same question gets the saved answer, for any user, so `clean` must only
 * use what is in the prompt. A change in the instructions is a new question.
 */
export async function askAi({ userId, instructions, prompt, schema, maxOutputTokens, clean }) {
  const model = getAiModel();
  if (!model) throw new AppError(503, 'AI_NOT_CONFIGURED', 'AI is not set up on this server');

  const inputHash = createHash('sha256').update(instructions + prompt).digest('hex');
  const saved = await AiAnswer.findOne({ inputHash, result: { $ne: null } });
  if (saved) return saved.result;

  await checkDailyLimit(userId);
  // Saved before the request, so failed requests count too: they also cost money.
  const answer = await AiAnswer.create({ user: userId, inputHash });
  answer.result = clean(await sendRequest({ model, instructions, prompt, schema, maxOutputTokens }));
  await answer.save();
  return answer.result;
}
