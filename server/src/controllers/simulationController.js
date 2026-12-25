import * as simulationService from '../services/simulationService.js';

export async function getImpact(req, res) {
  res.json(await simulationService.simulateService(req.project._id, req.params.serviceId));
}

export async function getRiskRanking(req, res) {
  res.json({ ranking: await simulationService.getRiskRanking(req.project._id) });
}
