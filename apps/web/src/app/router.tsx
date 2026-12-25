import { createBrowserRouter, createHashRouter, Navigate, type RouteObject } from 'react-router';
import { NotFound, RouteError } from './errors';
import { Root } from './Root';
import { usesHash } from './router-mode';
import { ScreenSkeleton } from './ScreenSkeleton';
import { appPath, STUDIO_TOOLS, PERFORMANCE, WORKSPACES } from './tools';

/* Each screen is loaded when it is first opened. The home page brings none of the app with it, and the other way round. */
const planned = [...STUDIO_TOOLS, PERFORMANCE]
  .filter((t) => t.milestone)
  .map<RouteObject>((t) => ({
    path: t.path,
    lazy: async () => ({ Component: (await import('@/features/planned/PlannedTool')).PlannedTool }),
  }));

/* A workspace address opens its main tool. "3d" and "projects" are tools themselves. */
const fronts = WORKSPACES.filter((w) => !w.tools.some((t) => t.path === w.path)).map<RouteObject>((w) => ({
  path: w.path,
  element: <Navigate to={appPath(w.tools[0].path)} replace />,
}));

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
      {
        path: '/app',
        lazy: async () => ({ Component: (await import('./shell/AppShell')).AppShell }),
        errorElement: <RouteError />,
        children: [
          {
            errorElement: <RouteError inside />,
            children: [
              {
                index: true,
                lazy: async () => ({ Component: (await import('@/features/dashboard/Dashboard')).Dashboard }),
              },
              {
                path: 'image-studio/convert',
                lazy: async () => ({ Component: (await import('@/features/converter/Converter')).Converter }),
              },
              {
                path: 'automation/presets',
                lazy: async () => ({ Component: (await import('@/features/presets/Presets')).Presets }),
              },
              {
                path: 'settings',
                lazy: async () => ({ Component: (await import('@/features/settings/SettingsScreen')).SettingsScreen }),
              },
              ...planned,
              ...fronts,
              { path: '*', element: <NotFound inside /> },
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
