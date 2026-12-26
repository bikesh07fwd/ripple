import * as simulationService from '../services/simulationService.js';
import { summarizeProject } from '../services/summaryService.js';

export async function getImpact(req, res) {
  res.json(await simulationService.simulateService(req.project._id, req.params.serviceId));
}

export async function getRiskRanking(req, res) {
  res.json({ ranking: await simulationService.getRiskRanking(req.project._id) });
}

export async function createSummary(req, res) {
  res.json({ summary: await summarizeProject(req.userId, req.project) });
}
