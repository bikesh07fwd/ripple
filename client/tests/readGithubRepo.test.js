import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseRepoUrl, readGithubRepo } from '../src/utils/readGithubRepo.js';

describe('parseRepoUrl', () => {
  it.each([
    ['https://github.com/acme/shop', 'HEAD', ''],
    ['github.com/acme/shop.git', 'HEAD', ''],
    [' acme/shop ', 'HEAD', ''],
    ['https://www.github.com/acme/shop/issues?q=1', 'HEAD', ''],
    ['https://github.com/acme/shop/tree/dev', 'dev', ''],
    ['https://github.com/acme/shop/tree/main/apps/web/', 'main', 'apps/web'],
  ])('understands %s', (address, branch, path) => {
    expect(parseRepoUrl(address)).toEqual({ owner: 'acme', repo: 'shop', branch, path });
  });

  it.each(['', 'shop', 'https://gitlab.com/acme/shop', 'https://github.com/acme', 'acme/shop now'])(
    'rejects "%s"',
    (address) => expect(() => parseRepoUrl(address)).toThrow(/GitHub address/),
  );
});

describe('readGithubRepo', () => {
  let tree; // what the fake GitHub lists
  let status;
  let downloads;

  beforeEach(() => {
    status = 200;
    downloads = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (url.startsWith('https://api.github.com/')) return Response.json({ tree }, { status });
      downloads.push(url.replace('https://raw.githubusercontent.com/acme/shop/', ''));
      return new Response('text');
    });
  });
  const list = (...paths) => paths.map((path) => ({ type: 'blob', path, size: 10 }));

  it('downloads only useful files, never .env, tests or downloaded code', async () => {
    tree = [
      ...list('package.json', '.env', '.env.example', 'README.md', 'src/app.js'),
      ...list('node_modules/x/package.json', 'src/tests/a.js', '.github/run.js'),
      { type: 'blob', path: 'src/huge.js', size: 5_000_000 },
      { type: 'tree', path: 'src' },
    ];
    const { name, files } = await readGithubRepo('acme/shop');

    expect(name).toBe('shop');
    expect(downloads).toEqual(['HEAD/package.json', 'HEAD/.env.example', 'HEAD/src/app.js']);
    expect(files.at(-1)).toEqual({ folder: 'src', name: 'app.js', text: 'text' });
  });

  it('reads only the linked folder', async () => {
    tree = list('package.json', 'apps/web/package.json', 'apps/web/src/a b.js', 'apps/website/x.js');
    const { name, files } = await readGithubRepo('https://github.com/acme/shop/tree/main/apps/web');

    expect(name).toBe('web');
    expect(downloads).toEqual(['main/apps/web/package.json', 'main/apps/web/src/a%20b.js']);
    expect(files.map(({ folder }) => folder)).toEqual(['', 'src']);
  });

  it('limits the downloads of a large repository, likely files first', async () => {
    const many = Array.from({ length: 400 }, (_, i) => `src/part${i}.js`);
    tree = list(...many, 'package.json', 'src/deep/config.js');
    await readGithubRepo('acme/shop');

    expect(downloads).toHaveLength(151);
    expect(downloads.slice(0, 2)).toEqual(['HEAD/package.json', 'HEAD/src/deep/config.js']);
  });

  it('explains a missing or private repository, and the GitHub limit', async () => {
    status = 404;
    await expect(readGithubRepo('acme/shop')).rejects.toThrow(/Private repositories do not work/);
    status = 403;
    await expect(readGithubRepo('acme/shop')).rejects.toThrow(/60 scans per hour/);
  });
});
