import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
}

interface RenderRoutesOptions {
  initialPath?: string;
  initialState?: unknown;
  queryClient?: QueryClient;
}

/** Renders routes in a memory router with a fresh query client. */
export function renderRoutes(
  routes: RouteObject[],
  {
    initialPath = '/',
    initialState,
    queryClient = createTestQueryClient(),
  }: RenderRoutesOptions = {},
): RenderResult & { router: ReturnType<typeof createMemoryRouter>; queryClient: QueryClient } {
  const router = createMemoryRouter(routes, {
    initialEntries: [
      {
        pathname: initialPath.split('?')[0] ?? '/',
        search: initialPath.includes('?') ? `?${initialPath.split('?')[1] ?? ''}` : '',
        state: initialState,
      },
    ],
  });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...result, router, queryClient };
}
