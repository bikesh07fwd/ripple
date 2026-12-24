import { describe, expect, it } from 'vitest';
import { simulateOutage } from '../../src/domain/impactEngine.js';

// Helpers so each test reads like the graph it describes.
// hard('api', 'db') means "api depends on db" with a hard link.
const hard = (source, target) => ({ source, target, type: 'hard' });
const soft = (source, target) => ({ source, target, type: 'soft' });
const toServices = (...ids) => ids.map((id) => ({ id }));

describe('simulateOutage', () => {
  describe('basic rules', () => {
    it('marks only the failed service when nothing depends on it', () => {
      const result = simulateOutage({
        services: toServices('db', 'api'),
        dependencies: [],
        failedServiceId: 'db',
      });

      expect(result).toEqual({
        db: { status: 'down', path: ['db'] },
        api: { status: 'ok', path: [] },
      });
    });

    it('spreads "down" along a chain of hard links', () => {
      const result = simulateOutage({
        services: toServices('db', 'api', 'web'),
        dependencies: [hard('web', 'api'), hard('api', 'db')],
        failedServiceId: 'db',
      });

      expect(result).toEqual({
        db: { status: 'down', path: ['db'] },
        api: { status: 'down', path: ['db', 'api'] },
        web: { status: 'down', path: ['db', 'api', 'web'] },
      });
    });

    it('does not affect the services that the failed service depends on', () => {
      const result = simulateOutage({
        services: toServices('db', 'api', 'web'),
        dependencies: [hard('web', 'api'), hard('api', 'db')],
        failedServiceId: 'api',
      });

      expect(result).toEqual({
        db: { status: 'ok', path: [] },
        api: { status: 'down', path: ['api'] },
        web: { status: 'down', path: ['api', 'web'] },
      });
    });
  });

  describe('soft links', () => {
    it('degrades a service whose soft dependency is down', () => {
      const result = simulateOutage({
        services: toServices('cache', 'api'),
        dependencies: [soft('api', 'cache')],
        failedServiceId: 'cache',
      });

      expect(result.api).toEqual({ status: 'degraded', path: ['cache', 'api'] });
    });

    it('spreads "degraded" through a hard link but not through a soft link', () => {
      const result = simulateOutage({
        services: toServices('cache', 'api', 'web', 'reports'),
        dependencies: [soft('api', 'cache'), hard('web', 'api'), soft('reports', 'api')],
        failedServiceId: 'cache',
      });

      expect(result.web).toEqual({ status: 'degraded', path: ['cache', 'api', 'web'] });
      expect(result.reports).toEqual({ status: 'ok', path: [] });
    });
  });

  describe('worst status wins', () => {
    // api is degraded by db directly, but goes down because of cache.
    const services = toServices('db', 'cache', 'api', 'web', 'reports');
    const dependencies = [
      soft('api', 'db'),
      hard('cache', 'db'),
      hard('api', 'cache'),
      hard('web', 'api'),
      soft('reports', 'api'),
    ];
    const expected = {
      db: { status: 'down', path: ['db'] },
      cache: { status: 'down', path: ['db', 'cache'] },
      api: { status: 'down', path: ['db', 'cache', 'api'] },
      web: { status: 'down', path: ['db', 'cache', 'api', 'web'] },
      reports: { status: 'degraded', path: ['db', 'cache', 'api', 'reports'] },
    };

    it('upgrades degraded to down and processes the dependents again', () => {
      const result = simulateOutage({ services, dependencies, failedServiceId: 'db' });

      expect(result).toEqual(expected);
    });

    it('gives the same result when the links are listed in reverse order', () => {
      const result = simulateOutage({
        services,
        dependencies: [...dependencies].reverse(),
        failedServiceId: 'db',
      });

      expect(result).toEqual(expected);
    });

    it('never lowers a service from down to degraded', () => {
      const result = simulateOutage({
        services: toServices('db', 'cache', 'api'),
        dependencies: [hard('api', 'db'), hard('cache', 'db'), soft('api', 'cache')],
        failedServiceId: 'db',
      });

      expect(result.api).toEqual({ status: 'down', path: ['db', 'api'] });
    });
  });

  describe('cycles', () => {
    it('terminates on a cycle of hard links', () => {
      const result = simulateOutage({
        services: toServices('a', 'b', 'c'),
        dependencies: [hard('a', 'b'), hard('b', 'c'), hard('c', 'a')],
        failedServiceId: 'a',
      });

      expect(result).toEqual({
        a: { status: 'down', path: ['a'] },
        c: { status: 'down', path: ['a', 'c'] },
        b: { status: 'down', path: ['a', 'c', 'b'] },
      });
    });

    it('terminates on a cycle of degraded services', () => {
      const result = simulateOutage({
        services: toServices('cache', 'a', 'b'),
        dependencies: [soft('a', 'cache'), hard('a', 'b'), hard('b', 'a')],
        failedServiceId: 'cache',
      });

      expect(result.a).toEqual({ status: 'degraded', path: ['cache', 'a'] });
      expect(result.b).toEqual({ status: 'degraded', path: ['cache', 'a', 'b'] });
    });

    it('keeps the failed service down when a cycle leads back to it', () => {
      const result = simulateOutage({
        services: toServices('db', 'api'),
        dependencies: [hard('api', 'db'), soft('db', 'api')],
        failedServiceId: 'db',
      });

      expect(result.db).toEqual({ status: 'down', path: ['db'] });
    });
  });

  describe('unknown services and input safety', () => {
    it('throws when the failed service does not exist', () => {
      expect(() =>
        simulateOutage({
          services: toServices('db'),
          dependencies: [],
          failedServiceId: 'ghost',
        }),
      ).toThrow('Unknown service: ghost');
    });

    it('ignores links to or from services that do not exist', () => {
      const result = simulateOutage({
        services: toServices('db', 'web'),
        // ghost sits between web and db, so impact must not pass through it.
        dependencies: [hard('ghost', 'db'), hard('web', 'ghost')],
        failedServiceId: 'db',
      });

      expect(result).toEqual({
        db: { status: 'down', path: ['db'] },
        web: { status: 'ok', path: [] },
      });
    });

    it('does not change its input', () => {
      const input = {
        services: toServices('db', 'api'),
        dependencies: [hard('api', 'db')],
        failedServiceId: 'db',
      };
      const copy = structuredClone(input);

      simulateOutage(input);

      expect(input).toEqual(copy);
    });
  });
});
