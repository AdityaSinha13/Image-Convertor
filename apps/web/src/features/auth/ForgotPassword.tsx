import { emailField } from '@pixelvolt/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '@/lib/api';
import { Alert, Form, link, Submit, Text, useSend } from './parts';
import { usePieces } from './stage';
import { usePageTitle } from './title';

export function ForgotPassword() {
  usePageTitle('Reset your password');
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const { busy, problem, fields, setFields, refused, refuse, send } = useSend();
  usePieces(Array(6).fill(!!sentTo));

  const submit = () => {
    const wrong = emailField.safeParse(email).error?.issues[0].message;
    if (wrong) {
      setFields({ email: wrong });
      return refuse();
    }
    void send(async () => {
      await api.post('/auth/forgot-password', { email });
      setSentTo(email.trim());
    });
  };
  const back = (
    <p className="text-center text-muted-foreground">
      <Link to="/login" className={link}>
        Back to sign in
      </Link>
    </p>
  );
  if (sentTo)
    return (
      <div className="grid gap-5">
        <Alert good>
          If <b className="[overflow-wrap:anywhere]">{sentTo}</b> has an account, a link is on its way.
        </Alert>
        <p className="text-muted-foreground">
          The link works for 15 minutes and only once. If nothing arrives, look in your spam folder, and check that this
          is the address you registered with.
        </p>
        <Submit type="button" onClick={() => setSentTo('')}>
          Use another address
        </Submit>
        {back}
      </div>
    );
  return (
    <Form onSubmit={submit} refused={refused}>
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
      <Submit busy={busy}>{busy ? 'Sending' : 'Send me a link'}</Submit>
      {back}
    </Form>
  );
}
