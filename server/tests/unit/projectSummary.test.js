import { describe, expect, it } from 'vitest';
import { buildSummaryPrompt } from '../../src/domain/projectSummary.js';
import { rankServices } from '../../src/domain/riskRanking.js';

function toPrompt(names, pairs, high = []) {
  const services = names.map((name) => ({
    id: name,
    name,
    criticality: high.includes(name) ? 'high' : 'medium',
  }));
  const dependencies = pairs.map(([source, target, type]) => ({ source, target, type }));
  const ranking = rankServices({ services, dependencies });
  return buildSummaryPrompt({ projectName: 'shop', services, dependencies, ranking });
}

// Every token costs money, so the prompt says each thing once.
describe('buildSummaryPrompt', () => {
  it('describes the map in a few lines', () => {
    const prompt = toPrompt(
      ['web', 'redis', 'db', 'mail'],
      [['web', 'db', 'hard'], ['web', 'redis', 'soft']],
      ['db'],
    );

    expect(prompt).toBe(
      `Project: shop
Needs:
web - hard: db. soft: redis.
Not linked: mail
High criticality: db
Outages, worst first:
db -> down: web
redis -> degraded: web`,
    );
  });

  it('puts services with the same effect in one line, and shortens long lists', () => {
    const outside = Array.from({ length: 12 }, (_, i) => `api${10 + i}`);
    const prompt = toPrompt(['web', ...outside], outside.map((name) => ['web', name, 'hard']));

    expect(prompt).toContain(`${outside.slice(0, 8).join(', ')} +4 more -> down: web`);
    expect(prompt.split('\n')).toHaveLength(5);
  });
});
