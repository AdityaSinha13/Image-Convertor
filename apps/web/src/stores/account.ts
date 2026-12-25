/* Who is signed in. The server decides that. This only remembers its last answer, and asks again when the page comes back
   into view, so nothing here has to be trusted. */
import type { AccountSettings, PendingView, UserView } from '@pixelvolt/shared';
import { create } from 'zustand';
import { api, isApiError, setCsrf, whenSignedOut } from '@/lib/api';
import { ACCOUNTS } from '@/lib/edition';
import { openDatabaseOf } from '@/lib/local-db';
import { adoptSettings, flushSettings, forgetSettings } from './settings-sync';

type Status =
  | 'checking'
  | 'guest'
  | 'in'
  /** The server did not answer, so nobody knows. */
  | 'unreachable';

interface Account {
  status: Status;
  user: UserView | null;
  /** A new account in this browser that still waits for its code. */
  pending: PendingView | null;
  /** The person was signed in on this page, and the session ended without them asking. */
  ended: boolean;
}

export const useAccount = create<Account>()(() => ({
  status: ACCOUNTS ? 'checking' : 'guest',
  user: null,
  pending: null,
  ended: false,
}));

export interface SignedIn {
  user: UserView;
  settings: AccountSettings | null;
  csrf: string;
}
type SessionAnswer = SignedIn | { user: null; pending: PendingView | null };

/** The account whose images are open on this page. */
let workspaceOf = '';
let checkedAt = 0;

export function enter({ user, settings, csrf }: SignedIn): void {
  // Someone else's images are still in memory. A fresh page is the one sure way to be rid of them.
  if (workspaceOf && workspaceOf !== user.id) return location.reload();
  setCsrf(csrf);
  checkedAt = Date.now();
  if (!workspaceOf) {
    workspaceOf = user.id;
    openDatabaseOf(user.id);
    adoptSettings(user.id, settings);
  }
  useAccount.setState({ status: 'in', user, pending: null, ended: false });
}

function leave(pending: PendingView | null = null): void {
  setCsrf('');
  forgetSettings();
  useAccount.setState((s) => ({ status: 'guest', user: null, pending, ended: s.ended || s.status === 'in' }));
}

let asking: Promise<void> | null = null;
/** Asks the server who this is. */
export const checkSession = (): Promise<void> => (asking ??= ask().finally(() => (asking = null)));

export async function sessionIsOver(): Promise<boolean> {
  await checkSession();
  return useAccount.getState().status === 'guest';
}
/** Settles when someone is signed in. */
export const signedIn = (): Promise<void> =>
  new Promise((ok) => {
    const stop = useAccount.subscribe(({ status }) => {
      if (status !== 'in') return;
      stop();
      ok();
    });
  });

async function ask(): Promise<void> {
  try {
    const answer = await api.get<SessionAnswer>('/auth/session');
    if (answer.user) enter(answer);
    else leave(answer.pending);
  } catch (e) {
    if (!isApiError(e)) throw e;
    // Losing the connection does not sign anyone out. The work here goes on without the server.
    useAccount.setState((s) => (s.status === 'in' ? s : { status: 'unreachable' }));
  }
}

const channel = ACCOUNTS && typeof BroadcastChannel === 'function' ? new BroadcastChannel('pixelvolt-account') : null;
const toSignIn = () => location.replace('/login?left=1');

/** Signs out here, or on every device, and then loads a fresh page so that nothing of the person stays in memory. */
export async function signOut(everywhere = false): Promise<void> {
  await flushSettings();
  try {
    await api.post(everywhere ? '/auth/logout-all' : '/auth/logout');
  } catch (e) {
    // Already signed out is what was wanted
    if (!isApiError(e, 'NOT_SIGNED_IN')) throw e;
  }
  forgetSettings();
  channel?.postMessage('left');
  toSignIn();
}
export const setUser = (user: UserView): void => useAccount.setState({ user });
export const setPending = (pending: PendingView | null): void => useAccount.setState({ pending });

/** Runs once, when the app starts. */
export function startAccount(): void {
  if (!ACCOUNTS) return;
  whenSignedOut(() => leave());
  void checkSession();
  channel?.addEventListener('message', () => useAccount.getState().status === 'in' && toSignIn());
  const again = () => {
    if (document.visibilityState === 'visible' && Date.now() - checkedAt > 60_000) void checkSession();
  };
  document.addEventListener('visibilitychange', again);
  addEventListener('focus', again);
  setInterval(again, 5 * 60_000);
}
