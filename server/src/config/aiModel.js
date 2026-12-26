import { createDeepInfra } from '@ai-sdk/deepinfra';

const MODEL = 'XiaomiMiMo/MiMo-V2.6-Pro';

// Returns null without a key. Ripple still works then, but scans use simple rules
// and there is no summary.
export function getAiModel() {
  const apiKey = process.env.DEEPINFRA_API_KEY;
  return apiKey ? createDeepInfra({ apiKey })(MODEL) : null;
}
