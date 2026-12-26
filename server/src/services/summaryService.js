import { buildSummaryPrompt, cleanSummary, SUMMARY_INSTRUCTIONS } from '../domain/projectSummary.js';
import { rankServices } from '../domain/riskRanking.js';
import { AppError } from '../utils/AppError.js';
import { aiSummarySchema } from '../validation/summarySchemas.js';
import { askAi } from './aiService.js';
import { loadGraph } from './simulationService.js';

// Explains the project in words: what it is, its biggest risks and what to improve.
export async function summarizeProject(userId, project) {
  const { services, dependencies } = await loadGraph(project._id);
  if (services.length === 0) {
    throw new AppError(400, 'NO_SERVICES', 'Add services before you ask for a summary');
  }

  const ranking = rankServices({ services, dependencies });
  const summary = await askAi({
    userId,
    instructions: SUMMARY_INSTRUCTIONS,
    prompt: buildSummaryPrompt({ projectName: project.name, services, dependencies, ranking }),
    schema: aiSummarySchema,
    maxOutputTokens: 1500,
    clean: (answer) => cleanSummary(answer, services.map(({ name }) => name)),
  });

  // The ids and numbers are ours, not the AI's.
  const rankByName = new Map(ranking.map((item) => [item.name, item]));
  const risks = summary.risks.map(({ service, problem }) => ({ ...rankByName.get(service), problem }));
  return { ...summary, risks };
}
