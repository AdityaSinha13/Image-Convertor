import { toast } from 'sonner';
import { create } from 'zustand';

export interface Note {
  id: number;
  text: string;
  bad: boolean;
  at: number;
}

interface Notes {
  list: Note[];
  unseen: number;
}

/** The last messages, for the notifications list. */
export const useNotes = create<Notes>()(() => ({ list: [], unseen: 0 }));

let next = 1;

interface NotifyOptions {
  /** Something went wrong, or needs attention. */
  bad?: boolean;
  action?: { label: string; run(): void };
}

/** Adds to the list only, for messages that are already on screen. */
export function keepNote(text: string, bad: boolean): void {
  const note = { id: next++, text, bad, at: Date.now() };
  useNotes.setState((s) => ({ list: [note, ...s.list].slice(0, 40), unseen: s.unseen + 1 }));
}

export function notify(text: string, { bad = false, action }: NotifyOptions = {}): void {
  keepNote(text, bad);
  const options = {
    duration: action ? 8000 : 5000,
    action: action && { label: action.label, onClick: () => action.run() },
  };
  if (bad) toast.warning(text, options);
  else toast.success(text, options);
}

export const seenNotes = (): void => useNotes.setState({ unseen: 0 });
export const clearNotes = (): void => useNotes.setState({ list: [], unseen: 0 });

/** Text for screen readers only. */
export const useAnnouncer = create<{ text: string }>()(() => ({ text: '' }));
export const say = (text: string): void => useAnnouncer.setState({ text });
