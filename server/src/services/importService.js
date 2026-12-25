import { ComposeError, parseCompose } from '../domain/composeParser.js';
import { Dependency } from '../models/Dependency.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { isDuplicateKeyError } from '../utils/isDuplicateKeyError.js';

const MAX_YAML_BYTES = 100 * 1024;

// Compose files have no owner or criticality. Users can edit these later.
const DEFAULT_OWNER = 'unassigned';
const DEFAULT_CRITICALITY = 'medium';

function parseOrFail(yaml) {
  if (Buffer.byteLength(yaml) > MAX_YAML_BYTES) {
    throw new AppError(413, 'YAML_TOO_LARGE', 'The file is too large. The limit is 100 KB');
  }

  try {
    return parseCompose(yaml);
  } catch (error) {
    if (!(error instanceof ComposeError)) throw error;
    const details = error.problems.map((message) => ({ field: 'yaml', message }));
    throw new AppError(422, 'INVALID_COMPOSE', error.message, details);
  }
}

/**
 * Compares the file with what the project already has. Saves nothing.
 *
 * Each link gets an action:
 *   add      - it is new
 *   skip     - the same link already exists
 *   conflict - it exists with the other type; the existing type is kept
 */
export async function previewImport(projectId, yaml) {
  const file = parseOrFail(yaml);
  const [existingServices, existingLinks] = await Promise.all([
    Service.find({ project: projectId }),
    Dependency.find({ project: projectId }),
  ]);

  const idByName = new Map(existingServices.map((service) => [service.name, service.id]));
  const typeByPair = new Map(
    existingLinks.map((link) => [`${link.source}>${link.target}`, link.type]),
  );

  const services = file.services.map((name) => ({
    name,
    action: idByName.has(name) ? 'skip' : 'add',
  }));

  const dependencies = file.dependencies.map((link) => {
    const pair = `${idByName.get(link.source)}>${idByName.get(link.target)}`;
    const existingType = typeByPair.get(pair);

    if (!existingType) return { ...link, action: 'add' };
    if (existingType === link.type) return { ...link, action: 'skip' };
    return { ...link, action: 'conflict', existingType };
  });

  return { services, dependencies };
}

// Works from the YAML again instead of trusting a preview sent by the client.
export async function saveImport(projectId, yaml) {
  const preview = await previewImport(projectId, yaml);
  const newServices = preview.services.filter((service) => service.action === 'add');
  const newLinks = preview.dependencies.filter((link) => link.action === 'add');

  try {
    await Service.insertMany(
      newServices.map(({ name }) => ({
        project: projectId,
        name,
        owner: DEFAULT_OWNER,
        criticality: DEFAULT_CRITICALITY,
      })),
    );

    // Read again to get the ids of both the old and the new services.
    const services = await Service.find({ project: projectId });
    const idByName = new Map(services.map((service) => [service.name, service._id]));

    await Dependency.insertMany(
      newLinks.map(({ source, target, type }) => ({
        project: projectId,
        source: idByName.get(source),
        target: idByName.get(target),
        type,
      })),
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(409, 'IMPORT_CONFLICT', 'The project changed during the import. Try again');
    }
    throw error;
  }

  return { servicesAdded: newServices.length, dependenciesAdded: newLinks.length };
}
