import * as importService from '../services/importService.js';

export async function preview(req, res) {
  res.json(await importService.previewImport(req.project._id, req.body.yaml));
}

export async function save(req, res) {
  res.json(await importService.saveImport(req.project._id, req.body.yaml));
}
