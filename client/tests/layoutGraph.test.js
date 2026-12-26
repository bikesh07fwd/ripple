import { describe, expect, it } from 'vitest';
import { layoutGraph, NODE_HEIGHT, NODE_WIDTH } from '../src/utils/layoutGraph.js';
import { buildLinkPath } from '../src/utils/linkPath.js';

// Turns [['web', 'api']] into services and links, as the API returns them.
function toGraph(pairs) {
  const names = [...new Set(pairs.flat())].sort();
  return {
    services: names.map((id) => ({ id })),
    dependencies: pairs.map(([source, target]) => ({ id: `${source}>${target}`, source, target })),
  };
}

// Reads "M x,y C x,y x,y x,y ..." and returns 50 points on every curve.
function samplePath(path) {
  const numbers = path.match(/-?[\d.]+/g).map(Number);
  const points = [];
  for (let i = 0; i + 7 < numbers.length; i += 6) {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = numbers.slice(i, i + 8);
    for (let step = 0; step <= 50; step += 1) {
      const t = step / 50;
      const [a, b, c, d] = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3];
      points.push({ x: a * x0 + b * x1 + c * x2 + d * x3, y: a * y0 + b * y1 + c * y2 + d * y3 });
    }
  }
  return points;
}

// Lists every link that passes behind a box it does not belong to.
function findOverlaps({ services, dependencies }) {
  const { positions, bends } = layoutGraph(services, dependencies);

  return dependencies.flatMap(({ id, source, target }) => {
    const start = { x: positions[source].x + NODE_WIDTH, y: positions[source].y + NODE_HEIGHT / 2 };
    const end = { x: positions[target].x, y: positions[target].y + NODE_HEIGHT / 2 };
    const line = samplePath(buildLinkPath([start, ...bends[id], end]));

    return services
      .filter((service) => service.id !== source && service.id !== target)
      .filter(({ id: other }) =>
        line.some(
          ({ x, y }) =>
            x > positions[other].x &&
            x < positions[other].x + NODE_WIDTH &&
            y > positions[other].y &&
            y < positions[other].y + NODE_HEIGHT,
        ),
      )
      .map((service) => `${id} passes behind ${service.id}`);
  });
}

describe('layoutGraph', () => {
  it('draws no link of the sample behind an unrelated service', () => {
    const sample = toGraph([
      ['web', 'gateway'],
      ['gateway', 'auth'],
      ['gateway', 'catalog'],
      ['gateway', 'orders'],
      ['auth', 'postgres'],
      ['auth', 'redis'],
      ['catalog', 'postgres'],
      ['catalog', 'redis'],
      ['orders', 'payments'],
      ['orders', 'postgres'],
      ['orders', 'rabbitmq'],
      ['payments', 'postgres'],
      ['notifications', 'rabbitmq'],
    ]);

    expect(findOverlaps(sample)).toEqual([]);
  });

  it('draws a link that skips several services around all of them', () => {
    const chain = toGraph([
      ['a', 'b'],
      ['b', 'c'],
      ['c', 'd'],
      ['a', 'd'],
    ]);

    expect(findOverlaps(chain)).toEqual([]);
  });

  it('puts 30 outside services in a grid instead of one long column', () => {
    const outside = Array.from({ length: 30 }, (_, i) => `service${i}`);
    const graph = toGraph([['cli', 'web'], ...outside.map((name) => ['web', name])]);
    const { positions } = layoutGraph(graph.services, graph.dependencies);
    const all = Object.values(positions);

    expect(new Set(all.map(({ x, y }) => `${x},${y}`)).size).toBe(32);
    expect(Math.max(...all.map(({ y }) => y)) - Math.min(...all.map(({ y }) => y))).toBeLessThan(900);
    expect(findOverlaps(graph)).toEqual([]);
  });

  it('places the services of a cycle', () => {
    const { positions } = layoutGraph(...Object.values(toGraph([['a', 'b'], ['b', 'a']])));

    expect(Object.keys(positions)).toEqual(['a', 'b']);
  });
});
