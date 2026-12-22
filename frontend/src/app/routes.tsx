import { UserRole } from '@hypoxy/contracts';
import type { ComponentType } from 'react';
import { Outlet, type RouteObject } from 'react-router';
import { AppShell } from '@/components/layout/app-shell';
import { AppLoading } from '@/components/common/app-loading';
import { RootLayout } from './root-layout';
import { AuthCallbackPage } from '@/features/auth/auth-callback-page';
import { HomeRedirect, RedirectIfSignedIn, RequireAuth, RequireRole } from '@/features/auth/guards';
import { LoginPage } from '@/features/auth/login-page';
import { NotFoundPage } from '@/features/errors/not-found-page';
import { RouteErrorPage } from '@/features/errors/route-error-page';

/** Loads a page on first visit, so each role downloads only its own pages (and charts). */
function page<M>(
  load: () => Promise<M>,
  pick: (module: M) => ComponentType,
): Pick<RouteObject, 'lazy'> {
  return { lazy: async () => ({ Component: pick(await load()) }) };
}

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <AppLoading />,
    children: [
      {
        path: '/login',
        element: (
          <RedirectIfSignedIn>
            <LoginPage />
          </RedirectIfSignedIn>
        ),
      },
      {
        path: '/register',
        element: (
          <RedirectIfSignedIn>
            <Outlet />
          </RedirectIfSignedIn>
        ),
        children: [
          {
            index: true,
            ...page(
              () => import('@/features/auth/register-page'),
              (m) => m.RegisterPage,
            ),
          },
        ],
      },
      { path: '/auth/callback', element: <AuthCallbackPage /> },
      {
        element: <RequireAuth />,
        children: [
          { index: true, element: <HomeRedirect /> },
          {
            element: <AppShell />,
            errorElement: <RouteErrorPage />,
            children: [
              {
                path: 'admin',
                element: <RequireRole roles={[UserRole.Admin]} />,
                children: [
                  { index: true, element: <HomeRedirect /> },
                  {
                    path: 'staff',
                    ...page(
                      () => import('@/features/admin/staff-page'),
                      (m) => m.StaffPage,
                    ),
                  },
                  {
                    path: 'patients',
                    ...page(
                      () => import('@/features/admin/admin-patients-page'),
                      (m) => m.AdminPatientsPage,
                    ),
                  },
                  {
                    path: 'bookings',
                    ...page(
                      () => import('@/features/bookings/admin-bookings-page'),
                      (m) => m.AdminBookingsPage,
                    ),
                  },
                  {
                    path: 'settings/:section?',
                    ...page(
                      () => import('@/features/admin/settings-page'),
                      (m) => m.SettingsPage,
                    ),
                  },
                ],
              },
              {
                element: <RequireRole roles={[UserRole.Doctor]} />,
                children: [
                  {
                    path: 'patients',
                    ...page(
                      () => import('@/features/patients/patients-page'),
                      (m) => m.PatientsPage,
                    ),
                  },
                  {
                    path: 'schedule',
                    ...page(
                      () => import('@/features/bookings/schedule-page'),
                      (m) => m.SchedulePage,
                    ),
                  },
                  {
                    path: 'patients/:patientId',
                    ...page(
                      () => import('@/features/patients/patient-detail-page'),
                      (m) => m.PatientDetailPage,
                    ),
                  },
                  {
                    path: 'sessions/:sessionId',
                    ...page(
                      () => import('@/features/sessions/session-page'),
                      (m) => m.SessionPage,
                    ),
                  },
                ],
              },
              {
                path: 'me',
                element: <RequireRole roles={[UserRole.Patient]} />,
                children: [
                  {
                    index: true,
                    ...page(
                      () => import('@/features/cabinet/overview-page'),
                      (m) => m.OverviewPage,
                    ),
                  },
                  {
                    path: 'sessions',
                    ...page(
                      () => import('@/features/cabinet/my-sessions-page'),
                      (m) => m.MySessionsPage,
                    ),
                  },
                  {
                    path: 'sessions/:sessionId',
                    ...page(
                      () => import('@/features/sessions/session-page'),
                      (m) => m.SessionPage,
                    ),
                  },
                  {
                    path: 'bookings',
                    ...page(
                      () => import('@/features/bookings/my-bookings-page'),
                      (m) => m.MyBookingsPage,
                    ),
                  },
                  {
                    path: 'bookings/new',
                    ...page(
                      () => import('@/features/bookings/book-page'),
                      (m) => m.BookPage,
                    ),
                  },
                  {
                    path: 'bookings/:bookingId/payment',
                    ...page(
                      () => import('@/features/bookings/payment-return-page'),
                      (m) => m.PaymentReturnPage,
                    ),
                  },
                  {
                    path: 'profile',
                    ...page(
                      () => import('@/features/cabinet/profile-page'),
                      (m) => m.ProfilePage,
                    ),
                  },
                ],
              },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];
