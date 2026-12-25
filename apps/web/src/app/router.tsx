import { lazy, type ComponentType } from 'react';
import { createBrowserRouter, createHashRouter, Navigate, type RouteObject } from 'react-router';
import { ACCOUNTS } from '@/lib/edition';
import { sessionIsOver, signedIn } from '@/stores/account';
import { NotFound, RouteError } from './errors';
import { GuestOnly, Protected } from './guards';
import { Root } from './Root';
import { usesHash } from './router-mode';
import { ScreenSkeleton } from './ScreenSkeleton';
import { appPath, STUDIO_TOOLS, PERFORMANCE, WORKSPACES } from './tools';

/* Each screen is loaded when it is first opened. The home page brings none of the app with it, and the other way round.

   Screens of the workspace are loaded by React and not by the router, because the router fetches a screen before it asks
   whether the visitor may see it, and the server does not hand these files to visitors. */
const member = (load: () => Promise<ComponentType>) => {
  const Screen = lazy(async () => {
    try {
      return { default: await load() };
    } catch (e) {
      // The server refuses these files once a session is over. Then the person signs in again and the screen follows.
      if (!ACCOUNTS || !(await sessionIsOver())) throw e;
      await signedIn();
      return { default: await load() };
    }
  });
  return <Screen />;
};

const plannedScreen = member(async () => (await import('@/features/planned/PlannedTool')).PlannedTool);
const planned = [...STUDIO_TOOLS, PERFORMANCE]
  .filter((t) => t.milestone)
  .map<RouteObject>((t) => ({ path: t.path, element: plannedScreen }));

/* A workspace address opens its main tool. "3d" and "projects" are tools themselves. */
const fronts = WORKSPACES.filter((w) => !w.tools.some((t) => t.path === w.path)).map<RouteObject>((w) => ({
  path: w.path,
  element: <Navigate to={appPath(w.tools[0].path)} replace />,
}));

const account: RouteObject = {
  path: 'account',
  element: member(async () => (await import('@/features/account/AccountPages')).AccountPages),
  children: [
    { index: true, element: <Navigate to="/app/account/profile" replace /> },
    { path: 'profile', element: member(async () => (await import('@/features/account/Profile')).Profile) },
    { path: 'security', element: member(async () => (await import('@/features/account/Security')).Security) },
    { path: 'sessions', element: member(async () => (await import('@/features/account/Sessions')).Sessions) },
    { path: 'preferences', element: member(async () => (await import('@/features/account/Preferences')).Preferences) },
  ],
};

export const routes: RouteObject[] = [
  {
    element: <Root />,
    hydrateFallbackElement: <ScreenSkeleton />,
    children: [
      {
        path: '/',
        errorElement: <RouteError />,
        lazy: async () => ({ Component: (await import('@/features/home/HomePage')).HomePage }),
      },
      { path: '/terms', lazy: async () => ({ Component: (await import('@/features/legal/Legal')).Terms }) },
      { path: '/privacy', lazy: async () => ({ Component: (await import('@/features/legal/Legal')).Privacy }) },
      {
        // One stage for all of them, so the crystal carries on from page to page
        errorElement: <RouteError />,
        lazy: async () => ({ Component: (await import('@/features/auth/AuthLayout')).AuthLayout }),
        children: [
          {
            element: <GuestOnly />,
            children: [
              { path: '/login', lazy: async () => ({ Component: (await import('@/features/auth/Login')).Login }) },
              {
                path: '/register',
                lazy: async () => ({ Component: (await import('@/features/auth/Register')).Register }),
              },
              {
                path: '/verify-email',
                lazy: async () => ({ Component: (await import('@/features/auth/VerifyEmail')).VerifyEmail }),
              },
            ],
          },
          {
            path: '/forgot-password',
            lazy: async () => ({ Component: (await import('@/features/auth/ForgotPassword')).ForgotPassword }),
          },
          {
            path: '/reset-password',
            lazy: async () => ({ Component: (await import('@/features/auth/ResetPassword')).ResetPassword }),
          },
          {
            element: <Protected />,
            children: [
              {
                path: '/welcome',
                element: member(async () => (await import('@/features/welcome/Welcome')).Welcome),
              },
            ],
          },
        ],
      },
      {
        path: '/app',
        element: <Protected />,
        errorElement: <RouteError />,
        children: [
          {
            element: member(async () => (await import('./shell/AppShell')).AppShell),
            children: [
              {
                errorElement: <RouteError inside />,
                children: [
                  {
                    index: true,
                    element: member(async () => (await import('@/features/dashboard/Dashboard')).Dashboard),
                  },
                  {
                    path: 'image-studio/convert',
                    element: member(async () => (await import('@/features/converter/Converter')).Converter),
                  },
                  {
                    path: 'automation/presets',
                    element: member(async () => (await import('@/features/presets/Presets')).Presets),
                  },
                  {
                    path: 'settings',
                    element: member(async () => (await import('@/features/settings/SettingsScreen')).SettingsScreen),
                  },
                  account,
                  ...planned,
                  ...fronts,
                  { path: '*', element: <NotFound inside /> },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
];

/** Addresses from 2.0 looked like /#/app/3d. They still open the right screen. */
function carryOldAddress(): void {
  if (!usesHash && location.hash.startsWith('#/app')) history.replaceState(null, '', location.hash.slice(1));
}

export function createRouter() {
  carryOldAddress();
  return usesHash ? createHashRouter(routes) : createBrowserRouter(routes);
}
