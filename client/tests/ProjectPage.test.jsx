import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api/client.js';
import { ProjectPage } from '../src/pages/ProjectPage.jsx';

// React Flow needs a real browser to measure boxes. These tests click the risk
// ranking instead, which runs the same simulation as clicking the graph.
vi.mock('../src/components/DependencyGraph.jsx', () => ({ DependencyGraph: () => null }));

const toService = (name) => ({ id: name, name, owner: 'Team', criticality: 'low' });

// A simulation where only `failedId` is down.
function toSimulation(failedId, ids) {
  const results = Object.fromEntries(ids.map((id) => [id, { status: 'ok', path: [] }]));
  results[failedId] = { status: 'down', path: [failedId] };
  return {
    failedServiceId: failedId,
    results,
    counts: { down: 0, degraded: 0 },
    affectedOwners: [{ owner: 'Team', services: [failedId] }],
  };
}

// The fake server. Tests change `serviceIds` and decide when a simulation replies.
let serviceIds;
let simulations; // { serviceId: { resolve, reject } }

beforeEach(() => {
  serviceIds = ['a', 'b', 'c'];
  simulations = {};

  vi.spyOn(api, 'get').mockImplementation((path) => {
    if (path.endsWith('/risk-ranking')) {
      const ranking = serviceIds.map((id) => ({ serviceId: id, name: id, down: 0, degraded: 0 }));
      return Promise.resolve({ ranking });
    }
    if (path.endsWith('/impact')) {
      const serviceId = path.split('/').at(-2);
      return new Promise((resolve, reject) => {
        simulations[serviceId] = { resolve, reject };
      });
    }
    return Promise.resolve({
      project: { id: 'p1', name: 'Shop' },
      services: serviceIds.map(toService),
      dependencies: [],
    });
  });
});

async function openPage(url = '/projects/p1') {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/projects/:projectId" element={<ProjectPage />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByText('Risk ranking');
}

const clickService = (name) => fireEvent.click(screen.getByRole('button', { name }));
const reply = (serviceId) =>
  act(async () => simulations[serviceId].resolve(toSimulation(serviceId, serviceIds)));

describe('simulating an outage', () => {
  it('refreshes the project when a service was deleted in another tab', async () => {
    await openPage();
    serviceIds = ['a', 'b']; // "c" is deleted somewhere else

    clickService('a');
    await reply('a');

    expect(screen.getByText(/changed somewhere else/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'c' })).toBeNull();

    clickService('a');
    await reply('a');
    expect(screen.getByText('If a goes down')).toBeTruthy();
  });

  it('shows the latest click when an older reply arrives last', async () => {
    await openPage();

    clickService('a');
    clickService('b');
    await reply('b');
    await reply('a');

    expect(screen.getByText('If b goes down')).toBeTruthy();
    expect(screen.queryByText('If a goes down')).toBeNull();
  });

  it('hides the error of an old click when a newer click worked', async () => {
    await openPage();

    clickService('a');
    clickService('b');
    await reply('b');
    await act(async () => simulations.a.reject(new Error('a failed')));

    expect(screen.getByText('If b goes down')).toBeTruthy();
    expect(screen.queryByText('a failed')).toBeNull();
  });

  it('starts with the outage that the search asked for', async () => {
    await openPage('/projects/p1?fail=b');
    await reply('b');

    expect(screen.getByText('If b goes down')).toBeTruthy();
  });

  it('still shows the error of the latest click', async () => {
    await openPage();

    clickService('a');
    await act(async () => simulations.a.reject(new Error('a failed')));

    expect(screen.getByText('a failed')).toBeTruthy();
  });
});
