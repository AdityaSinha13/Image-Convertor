import { passwordStrength } from '@pixelvolt/shared';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, isApiError } from '@/lib/api';
import { Alert, Form, link, Password, Submit, useSend } from './parts';
import { usePieces } from './stage';
import { Strength } from './Strength';
import { usePageTitle } from './title';

/** Taken from the address once and then removed from it, so it stays out of the history. */
let taken = '';
function readToken(): string {
  const found = /[#&]token=([\w-]+)/.exec(location.hash)?.[1];
  if (found) {
    taken = found;
    history.replaceState(history.state, '', location.pathname);
  }
  return taken;
}

export function ResetPassword() {
  usePageTitle('Choose a new password');
  const [token] = useState(readToken);
  const [state, setState] = useState<'checking' | 'ready' | 'bad' | 'offline'>(token ? 'checking' : 'bad');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const { busy, problem, fields, setFields, refused, refuse, send } = useSend();
  const judged = passwordStrength(password);
  const same = !!confirm && confirm === password;
  usePieces([judged.score > 0, judged.score > 1, judged.score > 2, judged.score > 3, judged.ok, judged.ok && same]);

  useEffect(() => {
    if (!token) return;
    api.post('/auth/reset-password/check', { token }).then(
      () => setState('ready'),
      (e: unknown) => setState(isApiError(e, 'OFFLINE', 'TOO_MANY') ? 'offline' : 'bad'),
    );
  }, [token]);

  const submit = () => {
    const wrong = {
      ...(!judged.ok && { password: judged.tip }),
      ...(!same && { confirmPassword: confirm ? 'The two passwords are different.' : 'Type the password once more.' }),
    };
    if (Object.keys(wrong).length) {
      setFields(wrong);
      return refuse();
    }
    void send(
      async () => {
        await api.post('/auth/reset-password', { token, password, confirmPassword: confirm });
        taken = '';
        // A fresh page: this browser was signed out as well
        location.replace('/login?reset=1');
      },
      (e) => {
        if (isApiError(e, 'RESET_INVALID')) setState('bad');
        return false;
      },
    );
  };
  if (state === 'checking') return <p className="py-20 text-center text-muted-foreground">Checking your link</p>;
  if (state !== 'ready')
    return (
      <div className="grid gap-5">
        <Alert>
          {state === 'bad'
            ? 'This link has expired or was already used.'
            : 'The link could not be checked. Try opening it again in a few minutes.'}
        </Alert>
        <p className="text-muted-foreground">Links work for 15 minutes and only once. Only the newest one counts.</p>
        <Link to="/forgot-password" className={link}>
          Get a new link
        </Link>
      </div>
    );
  return (
    <Form onSubmit={submit} refused={refused}>
      <Alert>{problem}</Alert>
      <Password
        label="New password"
        name="password"
        autoComplete="new-password"
        value={password}
        onChange={(v) => {
          setPassword(v);
          setFields({});
        }}
        error={password ? '' : fields.password}
        aria-invalid={!!fields.password}
      />
      {password && <Strength judged={fields.password ? { ...judged, tip: fields.password } : judged} />}
      <Password
        label="Confirm new password"
        name="confirmPassword"
        autoComplete="new-password"
        value={confirm}
        onChange={(v) => {
          setConfirm(v);
          setFields({});
        }}
        error={fields.confirmPassword}
      />
      <p className="text-sm text-muted-foreground">Every device that is signed in now will be signed out.</p>
      <Submit busy={busy}>{busy ? 'Saving' : 'Save new password'}</Submit>
    </Form>
  );
}
