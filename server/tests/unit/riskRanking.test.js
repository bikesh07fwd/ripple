import { describe, expect, it } from 'vitest';
import { rankServices } from '../../src/domain/riskRanking.js';

const hard = (source, target) => ({ source, target, type: 'hard' });
const soft = (source, target) => ({ source, target, type: 'soft' });
const toServices = (...names) => names.map((name) => ({ id: `id-${name}`, name }));
const withIds = (links) =>
  links.map((link) => ({ ...link, source: `id-${link.source}`, target: `id-${link.target}` }));

function rank(services, links) {
  const ranking = rankServices({ services, dependencies: withIds(links) });
  return ranking.map(({ name, down, degraded }) => [name, down, degraded]);
}

describe('rankServices', () => {
  it('ranks by number down, and does not count the failed service', () => {
    expect(rank(toServices('web', 'api', 'db'), [hard('web', 'api'), hard('api', 'db')])).toEqual([
      ['db', 2, 0],
      ['api', 1, 0],
      ['web', 0, 0],
    ]);
  });

  it('puts one down above many degraded', () => {
    const links = [soft('a', 'cache'), soft('b', 'cache'), soft('c', 'cache'), hard('a', 'db')];

    expect(rank(toServices('a', 'b', 'c', 'cache', 'db'), links).slice(0, 2)).toEqual([
      ['db', 1, 0],
      ['cache', 0, 3],
    ]);
  });

  it('breaks a tie on "down" by number degraded, then by name', () => {
    const links = [hard('x', 'b'), hard('y', 'a'), hard('z', 'c'), soft('x', 'c')];

    // a, b and c each take 1 service down. Only c also degrades one.
    expect(rank(toServices('x', 'y', 'z', 'b', 'a', 'c'), links)).toEqual([
      ['c', 1, 1],
      ['a', 1, 0],
      ['b', 1, 0],
      ['x', 0, 0],
      ['y', 0, 0],
      ['z', 0, 0],
    ]);
  });

  it('handles a cycle', () => {
    expect(rank(toServices('a', 'b'), [hard('a', 'b'), hard('b', 'a')])).toEqual([
      ['a', 1, 0],
      ['b', 1, 0],
    ]);
  });

  it('returns an empty list for an empty project', () => {
    expect(rank([], [])).toEqual([]);
  });
});
