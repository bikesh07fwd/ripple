import { describe, expect, it } from 'vitest';
import { buildPrompt, cleanAnswer } from '../../src/domain/serviceDetection.js';

const service = (name, why = '') => ({ name, why });
const link = (source, target, type = 'hard') => ({ source, target, type, why: '' });
const names = ({ services }) => services.map(({ name }) => name);
const pairs = ({ dependencies }) => dependencies.map(({ source, target }) => `${source}>${target}`);

describe('buildPrompt', () => {
  it('writes the clues as short lines and leaves out empty lists', () => {
    const parts = [{ path: '', libraries: ['express'], env: [], hosts: ['api.stripe.com'] }];
    expect(buildPrompt({ project: 'Shop', parts }, ['redis'])).toBe(
      'Project: Shop\nAlready on the map: redis\n\nFolder: (root)\nLibraries: express\nHosts: api.stripe.com',
    );
  });
});

describe('cleanAnswer', () => {
  it('makes names valid, also in links', () => {
    const answer = { services: [service('My API!'), service('Azure Speech')], dependencies: [link('my api', 'azure speech')] };
    const result = cleanAnswer(answer, []);
    expect(names(result)).toEqual(['my-api', 'azure-speech']);
    expect(pairs(result)).toEqual(['my-api>azure-speech']);
  });

  it('leaves out repeated services, self-links, repeated links and unknown services', () => {
    const answer = {
      services: [service('api'), service('API'), service('db'), service('???')],
      dependencies: [link('api', 'api'), link('api', 'db'), link('api', 'db', 'soft'), link('api', 'ghost')],
    };
    const result = cleanAnswer(answer, []);
    expect(names(result)).toEqual(['api', 'db']);
    expect(result.dependencies).toEqual([link('api', 'db')]);
  });

  it('links to a service that is already in the project, with its exact name', () => {
    const answer = { services: [service('web')], dependencies: [link('web', 'backend')] };
    const result = cleanAnswer(answer, ['Backend', 'redis']);
    expect(names(result)).toEqual(['web', 'Backend']);
    expect(pairs(result)).toEqual(['web>Backend']);
  });

  it('puts a reason on one line, because it becomes a YAML comment', () => {
    const answer = { services: [service('api', 'express\n  evil: {}')], dependencies: [] };
    expect(cleanAnswer(answer, []).services[0].why).toBe('express evil: {}');
  });
});
