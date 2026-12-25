# Putting PixelVolt online

One server hands out the app and keeps the accounts, at one address. That is what keeps the sign-in cookie safe, so do not put the app on one site and the server on another.

These steps were rehearsed with the production settings on one computer. The container itself has not been built, because there was no Docker where this was written, and no real host or mail service was tried. Do the check at the end.

## The short way: Render

1. **Database.** Make a free cluster at [MongoDB Atlas](https://www.mongodb.com/atlas) with a database user, and allow access from any address (`0.0.0.0/0`), because free hosts have no fixed one. Copy the connection string and put the password in it.
2. **Email.** In [Brevo](https://www.brevo.com), confirm your sender address and make an API key.
3. Open [this link](https://render.com/deploy?repo=https://github.com/AdityaSinha13/Image-Convertor), sign in, and fill in `MONGODB_URI`, `BREVO_API_KEY` and `EMAIL_FROM` (`PixelVolt <your sender address>`). Render reads the rest from `render.yaml` and makes both secrets.

On the free plan the site falls asleep after 15 minutes without visitors, so the next visit takes longer. Then go to "Check it" below. The rest of this page is for other hosts.

## What you need

| Part       | Any of these                                                                |
| ---------- | --------------------------------------------------------------------------- |
| A host     | One that runs a Dockerfile or Node.js 22.12: Render, Railway, Fly.io, a VPS |
| A database | [MongoDB Atlas](https://www.mongodb.com/atlas), or your own MongoDB         |
| Email      | An SMTP account, or [Brevo](https://www.brevo.com)                          |

**Free hosting and email.** Render's free web services [block SMTP](https://render.com/docs/outbound-connections), and so does Railway on its Hobby plan. Use `BREVO_API_KEY` there. Brevo's free plan sends [300 emails a day](https://help.brevo.com/hc/en-us/articles/208580669) and adds its own line to them. Emails from a domain you own arrive more reliably than from a Gmail address.

## Steps

1. **Database.** In Atlas, make a cluster and a database user. Under Network Access, allow your host's addresses. If your host has no fixed address, that means allowing any address, so give the database user a long random password. Copy the connection string and add `/pixelvolt` before the `?`.
2. **Host.** Make a new web service from your GitHub repository and choose Docker. It finds the `Dockerfile`.
3. **Settings.** Enter these in the host's environment settings, never in a file in the repository:

   | Name             | Value                                           |
   | ---------------- | ----------------------------------------------- |
   | `NODE_ENV`       | `production`                                    |
   | `CLIENT_URL`     | The full https address of the service           |
   | `MONGODB_URI`    | From step 1                                     |
   | `SESSION_SECRET` | A random text, see below                        |
   | `COOKIE_SECRET`  | Another random text                             |
   | `EMAIL_FROM`     | `PixelVolt <an address you own>`                |
   | `BREVO_API_KEY`  | Or the four `SMTP_` settings                    |
   | `TRUST_PROXY`    | `1` on most hosts                               |
   | `REDIS_URL`      | Optional. Useful once more than one server runs |

   To make a random text: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`

4. **Health check.** If the host asks for an address, it is `/api/health`.

The server refuses to start with weak or missing settings, and its log names each one that is wrong.

## Check it

- Create an account with your own address. The email has to arrive.
- Open **Devices** in the profile menu. The network shown has to start like your own address (search the web for "my IP"). If it does not, `TRUST_PROXY` is wrong, and everyone would share one limit on sign-in attempts. Try `2`.
- In a private window, open `/app` and `/v2/`. Both have to lead to the sign-in page.

## Then

- `pnpm site --app https://your-address`, commit and push. GitHub Pages then shows the home page and sends people to the real app. The `v2` folder stays readable there while Pages is on. To close that too, turn Pages off under Settings, Pages.
- Make yourself an administrator: `pnpm account you@example.com role admin`, with `MONGODB_URI` set to the online database.
- Turn on backups in Atlas if your plan has them.
