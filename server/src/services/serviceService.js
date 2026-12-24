import { Dependency } from '../models/Dependency.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { isDuplicateKeyError } from '../utils/isDuplicateKeyError.js';

function serviceNotFound() {
  return new AppError(404, 'SERVICE_NOT_FOUND', 'Service not found');
}

function toServiceError(error) {
  if (isDuplicateKeyError(error)) {
    return new AppError(409, 'SERVICE_NAME_TAKEN', 'This project already has a service with that name');
  }
  return error;
}

export async function addService(projectId, { name, owner, criticality }) {
  try {
    return await Service.create({ project: projectId, name, owner, criticality });
  } catch (error) {
    throw toServiceError(error);
  }
}

// Every query includes the project, so an id from another project is "not found".
export async function updateService(projectId, serviceId, changes) {
  let service;
  try {
    service = await Service.findOneAndUpdate({ _id: serviceId, project: projectId }, changes, {
      returnDocument: 'after',
    });
  } catch (error) {
    throw toServiceError(error);
  }

  if (!service) throw serviceNotFound();
  return service;
}

export async function deleteService(projectId, serviceId) {
  const service = await Service.findOne({ _id: serviceId, project: projectId });
  if (!service) throw serviceNotFound();

  // Links go first. If the second step fails, no link points to a missing service.
  await Dependency.deleteMany({
    project: projectId,
    $or: [{ source: service._id }, { target: service._id }],
  });
  await service.deleteOne();
}
