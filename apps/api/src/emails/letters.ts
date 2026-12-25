import type { Letter } from '../config/email';
import { env } from '../config/environment';
import { escapeHtml, firstName, layout, paragraph, small } from './layout';

type Content = Omit<Letter, 'to'>;
const hello = (name: string) => `Hello ${escapeHtml(firstName(name))},`;

export function verificationLetter(name: string, code: string, minutes: number): Content {
  return {
    // The code stays out of the subject, where a locked phone would show it
    subject: 'Your PixelVolt verification code',
    text: `Hello ${firstName(name)},

Your PixelVolt verification code is ${code}

Enter it on the page where you created your account. It works for ${minutes} minutes and only once.

Nobody from PixelVolt will ever ask you for this code. If you did not create an account, ignore this email and
nothing will happen.
`,
    html: layout({
      title: 'Confirm your email address',
      preview: `Your code works for ${minutes} minutes.`,
      body: `${paragraph(hello(name))}
${paragraph('Enter this code on the page where you created your account.')}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 22px"><tr>
<td align="center" bgcolor="#1e1934" style="padding:20px 8px;background:#1e1934;border:1px solid #443b66;border-radius:12px;font-family:Consolas,Menlo,monospace;font-size:36px;font-weight:700;letter-spacing:10px;color:#ffffff">${code}</td>
</tr></table>
${paragraph(`It works for <b style="color:#ffffff">${minutes} minutes</b> and only once.`)}
${small('Nobody from PixelVolt will ever ask you for this code. If you did not create an account, ignore this email and nothing will happen.')}`,
    }),
  };
}

export function resetLetter(name: string, token: string, minutes: number): Content {
  // After the # so that it never reaches a server log or another site
  const link = `${env.CLIENT_URL}/reset-password#token=${token}`;
  return {
    subject: 'Reset your PixelVolt password',
    text: `Hello ${firstName(name)},

Open this link to choose a new password:
${link}

It works for ${minutes} minutes and only once.

If you did not ask for this, ignore this email. Your password stays as it is.
`,
    html: layout({
      title: 'Choose a new password',
      preview: `The link works for ${minutes} minutes.`,
      body: `${paragraph(hello(name))}
${paragraph('Someone asked to reset the password of your PixelVolt account. If it was you, choose a new one here.')}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 24px"><tr>
<td bgcolor="#7a3cff" style="background:#7a3cff;border-radius:12px"><a href="${link}" style="display:inline-block;padding:15px 26px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none">Choose a new password</a></td>
</tr></table>
${paragraph(`The link works for <b style="color:#ffffff">${minutes} minutes</b> and only once.`)}
${small('If you did not ask for this, ignore this email. Your password stays as it is. Never forward this email: whoever opens the link can change your password.')}
${small(`If the button does not work, copy this address into your browser:<br><a href="${link}" style="color:#b99bff;word-break:break-all">${link}</a>`)}`,
    }),
  };
}

export function passwordChangedLetter(name: string, device: string, when: Date): Content {
  const at = `${when.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  const link = `${env.CLIENT_URL}/forgot-password`;
  return {
    subject: 'Your PixelVolt password was changed',
    text: `Hello ${firstName(name)},

The password of your PixelVolt account was changed on ${at}, from ${device}. Other devices were signed out.

If this was not you, reset your password now: ${link}
`,
    html: layout({
      title: 'Your password was changed',
      preview: 'If this was you, there is nothing to do.',
      body: `${paragraph(hello(name))}
${paragraph(`The password of your account was changed on ${at}, from ${escapeHtml(device)}. Other devices were signed out.`)}
${paragraph(`If this was not you, <a href="${link}" style="color:#b99bff">reset your password now</a>.`)}`,
    }),
  };
}
