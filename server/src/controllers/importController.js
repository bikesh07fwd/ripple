import * as detectService from '../services/detectService.js';
import * as importService from '../services/importService.js';

export async function detect(req, res) {
  res.json(await detectService.detectServices(req.userId, req.project._id, req.body));
}

export async function preview(req, res) {
  res.json(await importService.previewImport(req.project._id, req.body.yaml));
}

export async function save(req, res) {
  res.json(await importService.saveImport(req.project._id, req.body.yaml));
}
