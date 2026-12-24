import * as dependencyService from '../services/dependencyService.js';

export async function create(req, res) {
  const dependency = await dependencyService.addDependency(req.project._id, req.body);
  res.status(201).json({ dependency });
}

export async function remove(req, res) {
  await dependencyService.deleteDependency(req.project._id, req.params.dependencyId);
  res.status(204).end();
}
