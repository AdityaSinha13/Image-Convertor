/* One judge of passwords for the browser and the server, so the meter never promises what the server refuses. */

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

/** Words that attackers try first, in the form they have once capitals, digits and signs are taken away. */
const COMMON = new Set(
  (
    'password passwort passcode qwerty qwertyuiop qwertyui asdfgh asdfghjkl zxcvbn zxcvbnm qazwsx qazwsxedc letmein welcome ' +
    'admin administrator login iloveyou monkey dragon football baseball cricket sunshine princess superman batman master ' +
    'shadow michael jordan trustno freedom whatever starwars computer internet google facebook instagram whatsapp samsung ' +
    'iphone apple india bharat mumbai delhi krishna ganesh jaishreeram abc abcd abcde abcdef abcdefg abcdefgh secret ' +
    'changeme default test testing guest user hello pixelvolt'
  ).split(' '),
);
const LOOKS_LIKE: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
  '!': 'i',
};
const ROWS = ['abcdefghijklmnopqrstuvwxyz', 'qwertyuiopasdfghjklzxcvbnm', '01234567890', '09876543210'];

const letters = (s: string): string => s.toLowerCase().replace(/[^a-z]/g, '');
/** "P@ssw0rd2026!" is "password" with a costume on. */
const undressed = (s: string): string =>
  letters(
    s
      .toLowerCase()
      .replace(/^[^a-z]+|[^a-z]+$/g, '')
      .replace(/[013457@$!]/g, (c) => LOOKS_LIKE[c]),
  );

/** How many characters are left once runs such as "aaaa", "1234" and "qwerty" count as one. */
function realLength(password: string): number {
  const s = password.toLowerCase();
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const two = s.slice(i - 1, i + 1);
    const follows = i > 0 && (s[i] === s[i - 1] || ROWS.some((r) => r.includes(two)));
    if (!follows) n++;
  }
  return n;
}

export interface Strength {
  /** 0 is refused at once, 4 is excellent. */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  /** Good enough to use. */
  ok: boolean;
  /** What would make it better, or acceptable. */
  tip: string;
}

const LABELS = ['Too weak', 'Weak', 'Fair', 'Strong', 'Excellent'];

/** Judges a password. `about` holds what others can know about the person, such as their name and email. */
export function passwordStrength(password: string, about: string[] = []): Strength {
  const make = (score: Strength['score'], tip: string): Strength => ({
    score,
    label: LABELS[score],
    ok: score >= 2,
    tip,
  });
  if ([...password].length < PASSWORD_MIN)
    return make(password.length > 5 ? 1 : 0, `Use at least ${PASSWORD_MIN} characters.`);
  if (password.length > PASSWORD_MAX) return make(0, `Use at most ${PASSWORD_MAX} characters.`);

  const bare = [letters(password), undressed(password)];
  if (bare.some((b) => COMMON.has(b))) return make(0, 'This is one of the first passwords an attacker would try.');
  const known = about
    .flatMap((a) => a.toLowerCase().split(/[^a-z0-9]+/))
    .filter((w) => w.length > 3)
    .find((w) => password.toLowerCase().includes(w));
  if (known && password.length - known.length < 8) return make(1, 'Leave out your name and email address.');

  const real = realLength(password);
  if (real < 6) return make(1, 'Avoid repeats and runs such as 1234 or qwerty.');
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(password)).length;
  const points = real + (kinds - 1) * 2;
  if (points < 10) return make(1, 'Add another word, a number or a sign.');
  if (points < 14) return make(2, 'Good enough. A longer one is safer.');
  if (points < 19) return make(3, 'A strong password.');
  return make(4, 'An excellent password.');
}
