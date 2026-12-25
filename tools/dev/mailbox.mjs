/* A test inbox. It takes every email the server sends on this computer and shows it in the browser. Nothing leaves. */
import { createServer } from 'node:http';
import { simpleParser } from 'mailparser';
import { SMTPServer } from 'smtp-server';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const listen = (server, port) =>
  new Promise((ok, no) => {
    server.once('error', no);
    server.listen(port, '127.0.0.1', () => ok(server.address().port));
  });

export async function startMailbox({ smtp = 1025, http = 8025 } = {}) {
  const letters = [];
  const post = new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS', 'AUTH'],
    // Lets a test see what happens when a letter is not taken
    onRcptTo: ({ address }, _session, done) =>
      done(address.endsWith('@refused.test') ? new Error('No such mailbox') : undefined),
    onData(stream, _session, done) {
      simpleParser(stream).then((m) => {
        const to = [m.to].flat().flatMap((t) => t?.value.map((v) => v.address) ?? []);
        letters.unshift({
          id: letters.length + 1,
          to,
          from: m.from?.text,
          subject: m.subject,
          text: m.text,
          html: m.html || '',
          at: new Date(),
        });
        letters.splice(200);
        done();
      }, done);
    },
  });
  const web = createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    const html = (body, extra = {}) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...extra });
      res.end(body);
    };
    if (pathname === '/api/letters') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify(letters));
    }
    const one = /^\/letter\/(\d+)$/.exec(pathname);
    const letter = one && letters.find((l) => l.id === Number(one[1]));
    // Shown without scripts, whatever is inside
    if (letter)
      return html(letter.html || `<pre>${esc(letter.text)}</pre>`, { 'content-security-policy': "script-src 'none'" });
    html(`<!doctype html><meta charset="utf-8"><title>Test inbox</title><meta http-equiv="refresh" content="4">
<style>body{font:15px/1.5 system-ui;margin:0;background:#0a0815;color:#f3f0ff}main{max-width:820px;margin:auto;padding:32px 18px}
a{color:#b99bff}li{border-top:1px solid #272140;padding:12px 0;list-style:none}ul{padding:0}small{color:#a59dc2}</style>
<main><h1>Test inbox</h1><p>Every email PixelVolt sends on this computer lands here. Nothing is sent to real people.</p><ul>${
      letters
        .map(
          (l) =>
            `<li><a href="/letter/${l.id}" target="_blank">${esc(l.subject)}</a><br><small>To ${esc(l.to.join(', '))}, ${esc(l.at.toLocaleTimeString())}</small></li>`,
        )
        .join('') || '<li>Nothing yet.</li>'
    }</ul></main>`);
  });
  const ports = { smtp: await listen(post.server, smtp), http: await listen(web, http) };
  return {
    ...ports,
    letters,
    stop: () => Promise.all([new Promise((ok) => post.close(ok)), new Promise((ok) => web.close(ok))]),
  };
}
