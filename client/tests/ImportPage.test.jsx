import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api/client.js';
import { ImportPage } from '../src/pages/ImportPage.jsx';

// A fake folder with the given files, like the one the browser gives us.
function pickFolder(files) {
  const entries = Object.entries(files).map(([name, text]) => [
    name,
    { kind: 'file', getFile: async () => ({ size: text.length, text: async () => text }) },
  ]);
  window.showDirectoryPicker = async () => ({
    name: 'shop',
    async *entries() {
      yield* entries;
    },
  });
}

let detect; // the fake AI route

beforeEach(() => {
  detect = vi.fn();
  vi.spyOn(api, 'post').mockImplementation(async (path, body) =>
    path.endsWith('/detect') ? detect(body) : { services: [], dependencies: [] },
  );
  render(
    <MemoryRouter initialEntries={['/projects/p1/import']}>
      <Routes>
        <Route path="/projects/:projectId/import" element={<ImportPage />} />
      </Routes>
    </MemoryRouter>,
  );
});
afterEach(() => delete window.showDirectoryPicker);

const scan = () => fireEvent.click(screen.getByRole('button', { name: 'Choose a folder' }));
const yaml = () => screen.getByLabelText('docker-compose.yml').value;

const PACKAGE = '{"dependencies":{"express":"5","mongoose":"9"}}';

describe('scanning a folder', () => {
  it('shows what the AI found as editable text', async () => {
    pickFolder({ 'package.json': PACKAGE });
    detect.mockResolvedValue({
      services: [{ name: 'shop', why: 'express' }, { name: 'mongodb', why: 'mongoose' }],
      dependencies: [{ source: 'shop', target: 'mongodb', type: 'soft', why: 'mongoose' }],
    });
    scan();

    expect(await screen.findByText(/Found by AI/)).toBeTruthy();
    expect(yaml()).toBe(
      'services:\n  shop: # express\n    depends_on:\n      mongodb: # mongoose\n        required: false\n  mongodb: # mongoose\n',
    );
  });

  it('uses simple rules and says so when the AI fails', async () => {
    pickFolder({ 'package.json': PACKAGE });
    detect.mockRejectedValue(new Error('The daily limit for AI scans is reached'));
    scan();

    expect(await screen.findByText(/daily limit.*Simple rules were used/)).toBeTruthy();
    expect(yaml()).toContain('mongodb');
  });

  it('does not pay for the AI when there is a compose file', async () => {
    const compose = 'services:\n  api:\n    build: .\n    depends_on: [db]\n  db: {}\n';
    pickFolder({ 'package.json': PACKAGE, 'docker-compose.yml': compose });
    scan();

    expect(await screen.findByText(/used it as it is/)).toBeTruthy();
    expect(yaml()).toBe(compose);
    expect(detect).not.toHaveBeenCalled();
  });

  it('asks the AI when the compose file does not build the project itself', async () => {
    const compose = 'services:\n  admin:\n    depends_on: [db]\n  db: {}\n';
    pickFolder({ 'package.json': PACKAGE, 'docker-compose.yml': compose });
    detect.mockResolvedValue({ services: [{ name: 'shop', why: '' }], dependencies: [] });
    scan();

    expect(await screen.findByText(/Found by AI/)).toBeTruthy();
  });

  it('scans a GitHub repository', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) =>
      url.startsWith('https://api.github.com/')
        ? Response.json({ tree: [{ type: 'blob', path: 'package.json', size: 10 }] })
        : new Response(PACKAGE),
    );
    detect.mockResolvedValue({ services: [{ name: 'shop', why: '' }], dependencies: [] });
    fireEvent.change(screen.getByLabelText(/public repository/), { target: { value: 'acme/shop' } });
    fireEvent.click(screen.getByRole('button', { name: 'Scan repository' }));

    expect(await screen.findByText(/Found by AI/)).toBeTruthy();
    expect(detect.mock.calls[0][0]).toMatchObject({
      project: 'shop',
      parts: [{ libraries: ['express', 'mongoose'] }],
    });
  });
});
