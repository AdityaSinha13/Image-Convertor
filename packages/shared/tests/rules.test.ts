import { describe, expect, it } from 'vitest';
import { fullNameField, normalizeEmail, passwordStrength, RegisterInput, SettingsInput } from '../src/index';

describe('passwords', () => {
  it.each([
    ['', 0],
    ['short', 0],
    ['password123', 0],
    ['P@ssw0rd2026!', 0],
    ['Qwertyuiop1!', 0],
    ['aaaaaaaaaaaa', 1],
    ['1234567890123', 1],
  ])('%s is refused', (password, most) => {
    const s = passwordStrength(password);
    expect(s.ok).toBe(false);
    expect(s.score).toBeLessThanOrEqual(most);
    expect(s.tip).toBeTruthy();
  });
  it.each(['violet-Lantern-42', 'correct horse battery staple', 'नमस्ते-दुनिया-मेरी-चाबी'])('%s is accepted', (password) =>
    expect(passwordStrength(password).ok).toBe(true),
  );
  it('knows when a password is mostly the person', () => {
    expect(passwordStrength('aditya1999', ['Aditya Rao']).ok).toBe(false);
    expect(passwordStrength('aditya paints blue lanterns', ['Aditya Rao']).ok).toBe(true);
  });
  it('never gets worse when characters are added to a good one', () => {
    let last = 0;
    for (let i = 10; i <= 'violet-Lantern-42-by-the-sea'.length; i++) {
      const { score } = passwordStrength('violet-Lantern-42-by-the-sea'.slice(0, i));
      expect(score).toBeGreaterThanOrEqual(last);
      last = score;
    }
  });
});

it('compares addresses in one form', () => {
  expect(normalizeEmail('  Asha.Rao@Example.COM ')).toBe('asha.rao@example.com');
});
it.each(['Asha Rao', 'आदित्य सिन्हा', "Siobhán O'Brien", 'J.R.R. Tolkien', 'St. John', 'Jean-Luc', '李小龙'])(
  'accepts the name %s',
  (name) => expect(fullNameField.safeParse(name).success).toBe(true),
);
it.each(['A', '', 'Win at prize.com', 'www.prize', '<b>x</b>', 'a@b.c', 'http://x'])('refuses the name %s', (name) =>
  expect(fullNameField.safeParse(name).success).toBe(false),
);
it('names every field that is wrong', () => {
  const r = RegisterInput.safeParse({
    fullName: '',
    email: 'x',
    password: 'abc',
    confirmPassword: 'abd',
    acceptTerms: false,
  });
  expect([...new Set(r.error!.issues.map((i) => i.path[0]))].sort()).toEqual(['acceptTerms', 'email', 'fullName']);
});
it('settings may be sent in part, but nothing unknown', () => {
  expect(SettingsInput.safeParse({ theme: 'dark' }).success).toBe(true);
  expect(SettingsInput.safeParse({ theme: 'pink' }).success).toBe(false);
  expect(SettingsInput.safeParse({ role: 'admin' }).success).toBe(false);
});
