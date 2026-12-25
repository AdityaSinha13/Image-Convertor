/* Email programs understand far less than browsers: tables, inline styles, no scripts, no web fonts, no gradients to
   rely on. The logo is drawn as text beside a picture, so a blocked picture loses nothing. */
import { env } from '../config/environment';

export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The first word of a name. Enough for a greeting, and too short to carry a message to a stranger. */
export const firstName = (fullName: string): string => fullName.split(' ')[0].slice(0, 30);

const FONT = `font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif`;
export const paragraph = (html: string): string =>
  `<p style="margin:0 0 16px;${FONT};font-size:16px;line-height:1.6;color:#d9d3ee">${html}</p>`;
export const small = (html: string): string =>
  `<p style="margin:0 0 10px;${FONT};font-size:14px;line-height:1.55;color:#a59dc2">${html}</p>`;

export function layout({ title, preview, body }: { title: string; preview: string; body: string }): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#07060f">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#07060f" style="background:#07060f">
<tr><td align="center" style="padding:32px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td style="padding:0 6px 22px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:11px"><img src="${env.CLIENT_URL}/brand/icon-180.png" width="36" height="36" alt="" style="display:block;border:0;border-radius:9px"></td>
<td style="${FONT};font-size:20px;font-weight:700;letter-spacing:-.02em;color:#ffffff">PixelVolt</td>
</tr></table>
</td></tr>
<tr><td bgcolor="#7a3cff" style="height:4px;line-height:4px;font-size:0;border-radius:16px 16px 0 0;background:#7a3cff;background-image:linear-gradient(100deg,#c63bff,#7a3cff 52%,#4f7dff)">&nbsp;</td></tr>
<tr><td bgcolor="#131022" style="padding:34px 30px 24px;background:#131022;border-radius:0 0 16px 16px">
<h1 style="margin:0 0 18px;${FONT};font-size:26px;line-height:1.2;letter-spacing:-.02em;font-weight:700;color:#ffffff">${escapeHtml(title)}</h1>
${body}
</td></tr>
<tr><td style="padding:22px 6px 0">
${small(`PixelVolt sent this because someone used this address on <a href="${env.CLIENT_URL}" style="color:#b99bff">${escapeHtml(new URL(env.CLIENT_URL).host)}</a>. It is about your account, not advertising.`)}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
