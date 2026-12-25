import nodemailer from 'nodemailer';
import { env, production } from './environment';

export interface Letter {
  to: string;
  subject: string;
  html: string;
  text: string;
}
export type Send = (letter: Letter) => Promise<void>;

const [, FROM_NAME, FROM_ADDRESS] = /^\s*(?:"?([^"<]*?)"?\s*<)?([^<>\s]+@[^<>\s]+)>?\s*$/.exec(env.EMAIL_FROM) ?? [];

function bySmtp(): Send {
  const port = env.SMTP_PORT ?? (env.SMTP_HOST ? 587 : 1025);
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST || '127.0.0.1',
    port,
    secure: port === 465,
    // Never send a password or a code to a real mail server in the open
    requireTLS: production && port !== 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12_000,
  });
  return async (letter) => void (await transport.sendMail({ from: env.EMAIL_FROM, ...letter }));
}

/** Some hosts block SMTP on their free plans. This uses an ordinary web request. */
const byBrevo: Send = async ({ to, subject, html, text }) => {
  const answer = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: FROM_NAME || 'PixelVolt', email: FROM_ADDRESS },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!answer.ok) throw new Error(`Brevo answered ${answer.status}`);
};

export const send: Send = env.BREVO_API_KEY ? byBrevo : bySmtp();
