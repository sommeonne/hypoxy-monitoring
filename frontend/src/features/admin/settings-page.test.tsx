import type { GroupDto, SpecializationDto } from '@hypoxy/contracts';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, requestUrl } from '@/test/fixtures';
import { renderRoutes } from '@/test/render';
import { SettingsPage } from './settings-page';

const specializations: SpecializationDto[] = [
  { id: 's-1', name: 'Sports medicine', createdAt: '2026-12-01T10:00:00.000Z' },
];
const groups: GroupDto[] = [
  { id: 'g-1', number: 1, createdAt: '2026-12-01T10:00:00.000Z' },
  { id: 'g-2', number: 2, createdAt: '2026-12-01T10:00:00.000Z' },
];

const routes = [{ path: '/admin/settings/:section?', element: <SettingsPage /> }];

function stubApi() {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input) => {
      const url = requestUrl(input);
      if (url.includes('/specializations')) return Promise.resolve(jsonResponse(specializations));
      if (url.includes('/groups')) return Promise.resolve(jsonResponse(groups));
      return Promise.resolve(jsonResponse({ message: 'Not found' }, 404));
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SettingsPage', () => {
  it('opens the first list and shows a count on each tab', async () => {
    stubApi();
    renderRoutes(routes, { initialPath: '/admin/settings' });
    expect(await screen.findByText('Sports medicine')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Specializations 1' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await screen.findByRole('tab', { name: 'Patient groups 2' })).toBeInTheDocument();
    expect(screen.queryByText('Group 1')).not.toBeInTheDocument();
  });

  it('switches lists with the tabs and keeps the tab in the URL', async () => {
    stubApi();
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, { initialPath: '/admin/settings/specializations' });
    await user.click(await screen.findByRole('tab', { name: /patient groups/i }));
    expect(await screen.findByText('Group 1')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/settings/groups');
  });

  it('opens a list from its link', async () => {
    stubApi();
    renderRoutes(routes, { initialPath: '/admin/settings/groups' });
    expect(await screen.findByText('Group 2')).toBeInTheDocument();
  });

  it('sends an unknown section to the first list', async () => {
    stubApi();
    const { router } = renderRoutes(routes, { initialPath: '/admin/settings/colours' });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/admin/settings/specializations');
    });
  });
});
