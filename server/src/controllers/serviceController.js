import * as serviceService from '../services/serviceService.js';

export async function create(req, res) {
  res.status(201).json({ service: await serviceService.addService(req.project._id, req.body) });
}

export async function update(req, res) {
  const { serviceId } = req.params;
  res.json({ service: await serviceService.updateService(req.project._id, serviceId, req.body) });
}

export async function remove(req, res) {
  await serviceService.deleteService(req.project._id, req.params.serviceId);
  res.status(204).end();
}
