import { Command } from 'cmdk';
import { Home, Keyboard, LogOut, Plus, Search, Settings, SunMoon } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ACCOUNTS } from '@/lib/edition';
import { short } from '@/lib/text';
import { signOut, useAccount } from '@/stores/account';
import { pickFiles } from '@/stores/intake';
import { notify } from '@/stores/notes';
import { toggleTheme } from '@/stores/settings';
import { ACCOUNT_PAGES, ALL_TOOLS, appPath, titleOf, workspaceOf } from '../tools';
import { rank, type Hit } from './search';
import { openKeys, openSearch, useShell } from './ui';

const SETTINGS = [
  ['Theme', 'light dark mode appearance'],
  ['Accent colour', 'color brand'],
  ['Default export format', 'png jpg webp'],
  ['Default quality', 'compression jpg webp avif'],
  ['File names', 'naming pattern rename'],
  ['Save as ZIP or separate files', 'download'],
  ['Single-key shortcuts', 'keyboard accessibility'],
  ['Images at once', 'performance speed workers faster slower'],
  ['Privacy', 'upload data local device keep'],
];

const leave = () => signOut().catch((e: Error) => notify(e.message, { bad: true }));

function useHits(): Hit[] {
  const navigate = useNavigate();
  const member = useAccount((s) => s.status === 'in');
  const inApp = useLocation().pathname.startsWith('/app');
  return useMemo(() => {
    const go = (path: string) => () => void navigate(path);
    const tools = ALL_TOOLS.map<Hit>((t) => ({
      id: t.id,
      group: 'Tools',
      title: titleOf(t),
      note: t.milestone ? 'Not in version 3 yet' : (workspaceOf(t)?.name ?? 'PixelVolt'),
      icon: t.icon,
      later: !!t.milestone,
      words: `${t.name} ${t.about} ${t.words}`,
      run: go(appPath(t.path)),
    }));
    const act = (title: string, icon: Hit['icon'], words: string, run: () => void): Hit => ({
      id: title,
      group: 'Actions',
      title,
      note: 'Action',
      icon,
      words,
      run,
    });
    return [
      ...tools,
      act('Add images', Plus, 'open upload files photos', () => {
        if (inApp) return pickFiles();
        void navigate('/app');
      }),
      act('Switch light or dark theme', SunMoon, 'mode appearance night', toggleTheme),
      act('Show keyboard shortcuts', Keyboard, 'keys help hotkeys', openKeys),
      act('Go to the home page', Home, 'landing website start', go('/')),
      ...(member ? [act('Sign out', LogOut, 'log out logout leave account', () => void leave())] : []),
      ...(ACCOUNTS ? ACCOUNT_PAGES : []).map<Hit>((p) => ({
        id: p.id,
        group: 'Settings',
        title: p.name,
        note: 'Your account',
        icon: p.icon,
        words: `${p.about} ${p.words}`,
        run: go(appPath(p.path)),
      })),
      ...SETTINGS.map<Hit>(([title, words]) => ({
        id: `set:${title}`,
        group: 'Settings',
        title,
        note: 'Settings',
        icon: Settings,
        words: `${words} setting`,
        run: go(appPath('settings')),
      })),
    ];
  }, [navigate, inApp, member]);
}

const row =
  'grid min-h-11 cursor-pointer grid-cols-[20px_auto_1fr] items-center gap-3 rounded-md px-3 text-[15px] select-none data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground';

export function CommandSearch() {
  const open = useShell((s) => s.search);
  const [text, setText] = useState('');
  const hits = useHits();
  const found = useMemo(
    () => (text.trim() ? rank(hits, text) : hits.filter((h) => h.group !== 'Settings')),
    [hits, text],
  );

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      }
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, []);

  const change = (search: boolean) => {
    useShell.setState({ search });
    if (!search) setText('');
  };
  const item = (h: Hit) => (
    <Command.Item
      key={h.id}
      value={h.id}
      className={row}
      onSelect={() => {
        change(false);
        h.run();
      }}
    >
      <h.icon className="size-5 stroke-[1.7]" />
      <b className="font-medium">{h.title}</b>
      <span className="truncate text-right text-[13px] text-muted-foreground">{h.note}</span>
    </Command.Item>
  );
  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade bg-[#0b0b10a6]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[min(12dvh,110px)] left-1/2 z-50 flex max-h-[min(620px,76dvh)] w-[min(640px,calc(100vw-24px))] -translate-x-1/2 animate-fade flex-col overflow-hidden rounded-lg border bg-card text-foreground shadow-lift outline-none"
        >
          <Dialog.Title className="sr-only">Search PixelVolt</Dialog.Title>
          <Command shouldFilter={false} loop className="flex min-h-0 flex-col">
            <div className="flex items-center gap-3 border-b px-4 text-muted-foreground">
              <Search className="size-5 shrink-0" />
              <Command.Input
                value={text}
                onValueChange={setText}
                placeholder="Search tools, actions and settings"
                className="min-h-14 flex-1 bg-transparent text-[17px] text-foreground outline-none"
              />
              <kbd className="rounded-[5px] border px-1.5 font-sans text-xs pointer-coarse:hidden">Esc</kbd>
            </div>
            <Command.List label="Results" className="overflow-y-auto overscroll-contain p-2">
              <Command.Empty className="px-5 py-12 text-center text-muted-foreground">
                Nothing matches “{short(text, 40)}”. Try a simpler word, such as crop or background.
              </Command.Empty>
              {text.trim()
                ? found.map(item)
                : (['Actions', 'Tools'] as const).map((g) => (
                    <Command.Group
                      key={g}
                      heading={g}
                      className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-[13px] [&_[cmdk-group-heading]]:text-muted-foreground"
                    >
                      {found.filter((h) => h.group === g).map(item)}
                    </Command.Group>
                  ))}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
