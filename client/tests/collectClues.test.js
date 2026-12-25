import { describe, expect, it } from 'vitest';
import { collectClues } from '../src/utils/collectClues.js';
import { findComposeFile } from '../src/utils/composeText.js';

const file = (path, text) => ({
  folder: path.split('/').slice(0, -1).join('/'),
  name: path.split('/').at(-1),
  text,
});

describe('collectClues', () => {
  it('collects names from libraries, code and .env.example, for each app', () => {
    const files = [
      file('api/package.json', '{"dependencies":{"express":"5","openai":"4"},"devDependencies":{"jest":"1"}}'),
      file('api/src/ai/chat.js', 'const key = process.env.OPENAI_KEY;\nfetch("https://api.stripe.com/v1");'),
      file('api/.env.example', 'REDIS_URL=redis://localhost:6379\n'),
      file('jobs/requirements.txt', 'boto3==1.2  # storage\n'),
      file('jobs/main.py', 'bucket = os.getenv("S3_BUCKET")'),
    ];

    expect(collectClues('Shop', files)).toEqual({
      project: 'Shop',
      parts: [
        {
          path: 'api',
          libraries: ['express', 'openai'],
          env: ['OPENAI_KEY', 'REDIS_URL'],
          hosts: ['api.stripe.com', 'redis://'],
        },
        { path: 'jobs', libraries: ['boto3'], env: ['S3_BUCKET'], hosts: [] },
      ],
    });
  });

  it('never includes code, values, passwords or account names', () => {
    const files = [
      file('package.json', '{"dependencies":{"express":"5"}}'),
      file('.env.example', 'DATABASE_URL=postgres://admin:hunter2@private-db.acme.io/shop\nAPI_KEY=sk-secret\n'),
      file('app.js', 'const url = "https://acme-prod.eu.openai.azure.com"; const token = "sk-secret";'),
    ];
    const text = JSON.stringify(collectClues('Shop', files));

    for (const secret of ['admin', 'hunter2', 'private-db', 'sk-secret', 'acme-prod', 'const']) {
      expect(text).not.toContain(secret);
    }
    expect(text).toContain('openai.azure.com');
  });

  it('ignores addresses in comments and on this computer', () => {
    const code = '// see https://docs.redis.io\n * https://api.stripe.com\nfetch("http://localhost:3000")';
    expect(collectClues('Shop', [file('app.js', code)])).toBeNull();
  });

  it('keeps a very large project below the size limit', () => {
    const files = Array.from({ length: 60 }, (_, i) =>
      file(`app${i}/package.json`, JSON.stringify({ dependencies: Object.fromEntries(
        Array.from({ length: 60 }, (_, j) => [`some-long-library-name-${j}`, '1']),
      ) })),
    );
    expect(JSON.stringify(collectClues('Big', files)).length).toBeLessThan(16_000);
  });
});

describe('findComposeFile', () => {
  it('finds the top file with links, but ignores one that only starts a database', () => {
    const inner = file('old/compose.yml', 'services:\n  a:\n    depends_on: [b]\n');
    const top = file('docker-compose.yml', 'services:\n  x:\n    depends_on: [y]\n');
    const databaseOnly = file('docker-compose.yml', 'services:\n  mongo: {}\n');

    expect(findComposeFile([inner, top])).toBe(top);
    expect(findComposeFile([databaseOnly])).toBeUndefined();
  });
});
