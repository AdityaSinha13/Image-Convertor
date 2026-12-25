import type { PendingView } from '@pixelvolt/shared';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api, isApiError } from '@/lib/api';
import { enter, setPending, useAccount, type SignedIn } from '@/stores/account';
import { Alert, Form, link, Password, Submit, Text, useSend } from './parts';
import { flyThrough, useWholeCrystal } from './stage';
import { usePageTitle } from './title';

/** Keeps where the person was going while they move between these pages. */
export function useCarry(): (path: string) => string {
  const [query] = useSearchParams();
  const next = query.get('next');
  return (path) => (next ? `${path}?${new URLSearchParams({ next })}` : path);
}

export function Login() {
  usePageTitle('Sign in');
  useWholeCrystal();
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const carry = useCarry();
  const pending = useAccount((s) => s.pending);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [done, setDone] = useState(false);
  const { busy, problem, fields, setFields, refused, refuse, send } = useSend();

  const submit = () => {
    const missing = {
      ...(!email.trim() && { email: 'Enter your email address.' }),
      ...(!password && { password: 'Enter your password.' }),
    };
    if (Object.keys(missing).length) {
      setFields(missing);
      return refuse();
    }
    void send(
      async () => {
        const answer = await api.post<SignedIn>('/auth/login', { email, password, remember });
        setDone(true);
        await flyThrough();
        enter(answer);
      },
      (e) => {
        if (!isApiError(e, 'EMAIL_UNVERIFIED')) return false;
        const { pending: waiting, sent } = e.answer as { pending: PendingView; sent: boolean };
        setPending(waiting);
        void navigate(carry('/verify-email'), { state: { unsent: !sent } });
        return true;
      },
    );
  };
  const note = query.has('reset')
    ? 'Your password was changed. Sign in with the new one.'
    : query.has('left')
      ? 'You are signed out.'
      : query.has('ended')
        ? 'Your session has ended. Sign in to carry on where you were.'
        : '';
  return (
    <Form onSubmit={submit} refused={refused}>
      {!problem && <Alert good>{note}</Alert>}
      <Alert>{problem}</Alert>
      <Text
        label="Email address"
        type="email"
        name="email"
        autoComplete="username"
        inputMode="email"
        autoCapitalize="none"
        placeholder="name@example.com"
        value={email}
        onChange={setEmail}
        error={fields.email}
      />
      <Password
        label="Password"
        name="password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
        error={fields.password}
        aside={
          <Link to="/forgot-password" className={`${link} -my-3 py-3 text-sm`}>
            Forgot password?
          </Link>
        }
      />
      <Tick checked={remember} onChange={setRemember}>
        Remember me on this device for 30 days
      </Tick>
      <Submit busy={busy && !done} done={done}>
        {done ? 'Welcome back' : busy ? 'Signing in' : 'Sign in'}
      </Submit>
      <p className="text-center text-muted-foreground">
        New to PixelVolt?{' '}
        <Link to={carry('/register')} className={link}>
          Create a free account
        </Link>
      </p>
      {pending && (
        <p className="border-t pt-5 text-center text-sm text-muted-foreground">
          {pending.email} is still waiting for its code.{' '}
          <Link to={carry('/verify-email')} className={link}>
            Enter the code
          </Link>
        </p>
      )}
    </Form>
  );
}

export function Tick({
  checked,
  onChange,
  invalid,
  children,
}: {
  checked: boolean;
  onChange(value: boolean): void;
  invalid?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] leading-snug">
      <input
        type="checkbox"
        checked={checked}
        aria-invalid={invalid}
        onChange={(e) => onChange(e.target.checked)}
        className="size-[22px] shrink-0 cursor-pointer appearance-none rounded-[6px] border border-[#6d5fa3] bg-white/[.045] bg-center bg-no-repeat transition-colors checked:border-transparent checked:bg-[#8450ff] checked:bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22white%22%20stroke-width=%223.2%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M6%2012.5l4%204%208-9%22/%3E%3C/svg%3E')] forced-colors:appearance-auto"
      />
      <span>{children}</span>
    </label>
  );
}
