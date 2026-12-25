# The server's addresses

Everything is under `/api/v1` and speaks JSON. The app and the server share one address.

**Signing in** is a cookie that scripts cannot read. **Changes** by a signed-in person need the header `x-csrf-token` with the value from `GET /auth/session`. Requests that say they come from another site are refused.

**Problems** always look like this, with a fitting HTTP status:

```json
{ "error": { "code": "EMAIL_TAKEN", "message": "…", "fields": { "email": "…" }, "retryAfter": 60 } }
```

`packages/shared/src/account.ts` lists every code and the exact rules for each body. A field that is not listed there is refused.

| Address                                 | Who     | What it does                                                                              |
| --------------------------------------- | ------- | ----------------------------------------------------------------------------------------- |
| `POST /auth/register`                   | anyone  | Makes an unverified account and sends a code                                              |
| `POST /auth/verify-email`               | visitor | Takes the code, activates the account and signs in. Only from the browser that registered |
| `POST /auth/resend-code`                | visitor | A new code, at most one a minute. The old one stops working                               |
| `POST /auth/login`                      | anyone  | Signs in. `403 EMAIL_UNVERIFIED` leads to the code, `403 ACCOUNT_SUSPENDED` is final      |
| `GET /auth/session`                     | anyone  | Who is signed in, their settings and the security token, or `user: null`                  |
| `POST /auth/forgot-password`            | anyone  | Always `202`. Sends a link if the address has an account                                  |
| `POST /auth/reset-password/check`       | anyone  | Whether a link still works                                                                |
| `POST /auth/reset-password`             | anyone  | Sets a new password and signs out every device                                            |
| `POST /auth/change-password`            | member  | Needs the current password. Signs out the other devices                                   |
| `POST /auth/logout`, `/logout-all`      | member  | Ends this session, or all of them                                                         |
| `PATCH /users/me`                       | member  | Changes the name                                                                          |
| `PUT /users/me/interests`               | member  | What they use PixelVolt for                                                               |
| `POST /users/me/onboarding`             | member  | Finishes or skips the welcome steps                                                       |
| `PATCH /users/me/settings`              | member  | Settings and presets, only the fields that changed                                        |
| `GET`, `PUT`, `DELETE /users/me/avatar` | member  | Their picture. At most 100 KB and 512 pixels, judged by its content                       |
| `GET /users/me/sessions`                | member  | Where they are signed in                                                                  |
| `DELETE /users/me/sessions/:id`         | member  | Signs out one of their devices. `404` for anyone else's                                   |
| `DELETE /users/me/sessions`             | member  | Signs out all other devices                                                               |
| `GET /admin/status`                     | admin   | Whether the database, Redis and email are set up                                          |
| `GET /api/health`                       | anyone  | For hosts. `503` while the database is away                                               |

## Limits

| What            | How often                                                                    |
| --------------- | ---------------------------------------------------------------------------- |
| Wrong passwords | 8 in 15 minutes for one address from one network, 50 an hour for one network |
| Codes           | 5 tries for each code, 10 minutes, one letter a minute, 8 a day              |
| New accounts    | 10 an hour for one network                                                   |
| Password links  | 4 an hour for one address, 15 minutes, one use                               |
| Everything      | 600 requests in 5 minutes for one network                                    |
