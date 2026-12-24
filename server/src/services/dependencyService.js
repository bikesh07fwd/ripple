import { Dependency } from '../models/Dependency.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { isDuplicateKeyError } from '../utils/isDuplicateKeyError.js';

export async function addDependency(projectId, { source, target, type }) {
  if (source === target) {
    throw new AppError(400, 'SELF_LINK', 'A service cannot depend on itself');
  }

  // Both services must be in this project. This also blocks cross-project links.
  const found = await Service.countDocuments({ _id: { $in: [source, target] }, project: projectId });
  if (found !== 2) {
    throw new AppError(404, 'SERVICE_NOT_FOUND', 'Both services must exist in this project');
  }

  try {
    return await Dependency.create({ project: projectId, source, target, type });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(409, 'DUPLICATE_LINK', 'This dependency already exists');
    }
    throw error;
  }
}

export async function deleteDependency(projectId, dependencyId) {
  const { deletedCount } = await Dependency.deleteOne({ _id: dependencyId, project: projectId });

  if (deletedCount === 0) {
    throw new AppError(404, 'DEPENDENCY_NOT_FOUND', 'Dependency not found');
  }
}
