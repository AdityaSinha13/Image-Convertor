import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Hint } from '@/components/fields';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { pickFiles } from '@/stores/intake';
import { pressInTool } from '@/features/studio/tool-frame';
import { toggleTheme, useSettings } from '@/stores/settings';
import { ALL_TOOLS, appPath } from '../tools';
import { openKeys, useShell } from './ui';

export const KEYS: readonly (readonly [string, string])[] = [
  ['Ctrl K', 'Search everything'],
  ['1 to 9, 0', 'Switch between the main tools'],
  [',', 'Settings'],
  ['A', 'Add images'],
  ['T', 'Light or dark'],
  ['?', 'Show shortcuts'],
  ['Ctrl V', 'Paste an image'],
  ['Ctrl O', 'Open files'],
];

const typing = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || /^(SELECT|TEXTAREA)$/.test(target.tagName)) return true;
  return target instanceof HTMLInputElement && !/^(checkbox|radio|range)$/.test(target.type);
};
/** Keys that work the button or link that has the focus. */
const onControl = (target: EventTarget | null, key: string): boolean =>
  target instanceof HTMLElement && !!target.closest('button, a, input') && /^(Enter| |Arrow\w+|Tab|Escape)$/.test(key);
const dialogOpen = () => !!document.querySelector('[role=dialog][data-state=open], [role=listbox][data-state=open]');

/** Keys that work anywhere in the app, but never while typing or while a dialog is open. */
export function useShortcuts(): void {
  const navigate = useNavigate();
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.defaultPrevented || dialogOpen()) return;
      // The menu can have the focus while a tool is open, and the tool's own keys should still work
      const pass = () => {
        if (!onControl(e.target, e.key) && pressInTool(e)) e.preventDefault();
      };
      if (e.altKey) return pass();
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 'o') {
          e.preventDefault();
          pickFiles();
        } else pass();
        return;
      }
      if (typing(e.target)) return;
      if (!useSettings.getState().keys) return pass();
      const tool = ALL_TOOLS.find((t) => t.key === e.key);
      const k = e.key.toLowerCase();
      if (tool) void navigate(appPath(tool.path));
      else if (k === 'a') pickFiles();
      else if (k === 't') toggleTheme();
      // Tools have more keys than the app, and list all of them
      else if (e.key === '?' && !pressInTool(e)) openKeys();
      else if (e.key !== '?') pass();
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [navigate]);
}

export function KeyList() {
  const [text, setText] = useState('');
  const t = text.trim().toLowerCase();
  const found = KEYS.filter(([k, d]) => `${k} ${d}`.toLowerCase().includes(t));
  return (
    <div className="grid gap-4">
      <Input
        type="search"
        placeholder="Search shortcuts"
        aria-label="Search shortcuts"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {found.length ? (
        <dl>
          {found.map(([k, d]) => (
            <div key={k} className="grid grid-cols-[120px_1fr] gap-3 border-t py-[7px] text-sm">
              <dt className="font-medium">{k}</dt>
              <dd className="text-muted-foreground">{d}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <Hint>No shortcut matches.</Hint>
      )}
      <Hint>On a Mac, use Command in place of Ctrl.</Hint>
    </div>
  );
}

export const KeysDialog = () => (
  <Dialog
    width="narrow"
    title="Keyboard shortcuts"
    open={useShell((s) => s.keys)}
    onOpenChange={(keys) => useShell.setState({ keys })}
  >
    <KeyList />
  </Dialog>
);
