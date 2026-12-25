import type { PendingView } from '@pixelvolt/shared';
import { motion } from 'framer-motion';
import { useEffect, useId, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api, isApiError } from '@/lib/api';
import { enter, setPending, useAccount, type SignedIn } from '@/stores/account';
import { CodeInput } from './CodeInput';
import { useCarry } from './Login';
import { Alert, Form, link, Problem, Submit, useSend } from './parts';
import { usePieces } from './stage';
import { usePageTitle } from './title';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Counts down from the server's numbers. Moments are kept, not seconds, so a sleeping tab stays right. */
function useCountdown(pending: PendingView | null) {
  const [now, setNow] = useState(() => Date.now());
  const [ends, setEnds] = useState({ of: pending, resend: 0, code: 0 });
  if (ends.of !== pending || !ends.resend)
    setEnds({
      of: pending,
      resend: now + (pending?.resendIn ?? 0) * 1000 || 1,
      code: now + (pending?.expiresIn ?? 0) * 1000,
    });
  useEffect(() => {
    // The moment the countdown started may be older than this answer
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [pending]);
  const left = (end: number) => Math.max(0, Math.ceil((end - now) / 1000));
  return { resendIn: left(ends.resend), expiresIn: left(ends.code) };
}

export function VerifyEmail() {
  usePageTitle('Confirm your email address');
  const status = useAccount((s) => s.status);
  const pending = useAccount((s) => s.pending);
  const carry = useCarry();
  const [code, setCode] = useState('');
  const [done, setDone] = useState(false);
  const [note, setNote] = useState('');
  /** The account was made, but the mail server did not take the letter. */
  const [unsent, setUnsent] = useState(!!(useLocation().state as { unsent?: boolean } | null)?.unsent);
  const { busy, problem, setProblem, refused, refuse, send } = useSend();
  const { resendIn, expiresIn } = useCountdown(pending);
  const help = useId();
  usePieces(
    Array.from({ length: 6 }, (_, i) => i < code.length),
    done,
  );

  const verify = (typed: string) => {
    if (done) return;
    if (typed.length < 6) {
      setProblem('Enter all six digits.');
      return refuse();
    }
    setNote('');
    void send(
      async () => {
        const answer = await api.post<SignedIn>('/auth/verify-email', { code: typed });
        setDone(true);
        // Time to see the crystal close
        await new Promise((ok) => setTimeout(ok, 1500));
        enter(answer);
      },
      (e) => {
        if (isApiError(e, 'CODE_WRONG', 'CODE_LOCKED')) setCode('');
        if (isApiError(e, 'CODE_EXPIRED', 'CODE_LOCKED') && pending) setPending({ ...pending, expiresIn: 0 });
        if (isApiError(e, 'NO_VERIFICATION')) setPending(null);
        return false;
      },
    );
  };
  const resend = () => {
    setNote('');
    void send(async () => {
      const answer = await api.post<{ pending: PendingView; sent: boolean }>('/auth/resend-code');
      setPending(answer.pending);
      setUnsent(!answer.sent);
      setCode('');
      if (answer.sent) setNote('A new code is on its way. The old one no longer works.');
    });
  };

  if (status === 'checking') return <p className="py-20 text-center text-muted-foreground">One moment</p>;
  if (!pending)
    return (
      <div className="grid gap-5">
        <Alert>{problem || 'There is no code waiting in this browser.'}</Alert>
        <p className="text-muted-foreground">
          Sign in with the email and password you registered with. If your address still has to be confirmed, you get a
          new code.
        </p>
        <Link to={carry('/login')} className={link}>
          Go to sign in
        </Link>
      </div>
    );
  return (
    <Form onSubmit={() => verify(code)} refused={refused}>
      {unsent && !expiresIn && (
        <Alert>
          Your account is ready, but the email could not be sent. Check that the address is right, then ask for a new
          code.
        </Alert>
      )}
      <p className="text-[17px] leading-normal">
        {expiresIn || code || done ? 'Enter the six digits we sent to ' : 'There is no working code right now for '}
        <b className="font-semibold [overflow-wrap:anywhere]">{pending.email}</b>.
      </p>
      <CodeInput
        value={code}
        onChange={(v) => {
          setCode(v);
          if (problem) setProblem('');
        }}
        onComplete={verify}
        invalid={!!problem}
        good={done}
        describedBy={help}
      />
      <div id={help} className="grid gap-1.5">
        <Problem>{problem}</Problem>
        {note && !problem && (
          <p role="status" className="text-sm text-success">
            {note}
          </p>
        )}
        <p className="text-sm text-muted-foreground tabular-nums">
          {done
            ? 'Your address is confirmed.'
            : expiresIn
              ? `The code works for another ${clock(expiresIn)}.`
              : unsent
                ? ''
                : 'The code has expired. Ask for a new one.'}
        </p>
      </div>
      <Submit busy={busy && !done} done={done}>
        {done ? 'Verified' : 'Verify'}
      </Submit>
      {!done && (
        <motion.div exit={{ opacity: 0 }} className="grid gap-1 text-center text-sm text-muted-foreground">
          <p>
            Nothing there? Look in your spam folder, or{' '}
            <button
              type="button"
              disabled={resendIn > 0 || busy}
              onClick={resend}
              className={`${link} min-h-11 tabular-nums disabled:text-muted-foreground disabled:no-underline`}
            >
              {resendIn > 0 ? `send a new code in ${resendIn} s` : 'send a new code'}
            </button>
          </p>
          <p>
            Wrong address?{' '}
            <Link to={carry('/register')} className={`${link} inline-block py-2.5`}>
              Start again
            </Link>
          </p>
        </motion.div>
      )}
    </Form>
  );
}
