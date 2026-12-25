import { z } from './zod';
import { PASSWORD_MAX, passwordStrength } from './password';

export const ROLES = ['user', 'admin', 'superadmin'] as const;
export const ACCOUNT_STATUSES = ['pending_verification', 'active', 'suspended', 'deleted'] as const;
export type Role = (typeof ROLES)[number];
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const INTERESTS = ['image-editing', 'ai-enhancement', 'graphic-design', '3d-modeling', 'automation'] as const;
export type Interest = (typeof INTERESTS)[number];

/** Changes when the terms or the privacy notice change, so it is known what each person agreed to. */
export const TERMS_VERSION = '2026-12-25';
export const CODE_LENGTH = 6;

/** The one form an address is stored and compared in. */
export const normalizeEmail = (email: string): string => email.normalize('NFKC').trim().toLowerCase();

export const emailField = z
  .string()
  .transform((s) => s.trim())
  .pipe(z.email('Enter an email address such as name@example.com.').max(254, 'That address is too long.'));

/* Names end up in emails, so they may not hold links or markup */
export const fullNameField = z
  .string()
  .transform((s) => s.normalize('NFC').replace(/\s+/g, ' ').trim())
  .pipe(
    z
      .string()
      .min(2, 'Enter your full name.')
      .max(80, 'Use at most 80 characters.')
      .regex(/^[\p{L}\p{M}][\p{L}\p{M}\p{N} .,'’-]*$/u, 'Use letters, spaces, dots, hyphens and apostrophes.')
      .refine(
        (s) => !/^www\.|\.(com|net|org|info|biz|xyz|site|shop|online|link|top|app|dev|io|co|in|me|ru|cn)\b/i.test(s),
        {
          message: 'A name cannot be a web address.',
        },
      ),
  );

const typedPassword = z.string().min(1, 'Enter your password.').max(PASSWORD_MAX, 'That is too long.');
const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

const strong = (password: string, about: string[], ctx: z.RefinementCtx, path = 'password') => {
  const s = passwordStrength(password, about);
  if (!s.ok) ctx.addIssue({ code: 'custom', path: [path], message: s.tip });
};
const same = (v: { password: string; confirmPassword: string }, ctx: z.RefinementCtx) => {
  if (v.password !== v.confirmPassword)
    ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'The two passwords are different.' });
};

/* Strict objects: a field nobody asked for, such as "role", is refused and not quietly passed on */
export const RegisterInput = z
  .strictObject({
    fullName: fullNameField,
    email: emailField,
    password: z.string(),
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, 'Accept the terms and the privacy notice to continue.'),
  })
  .superRefine((v, ctx) => {
    strong(v.password, [v.fullName, v.email.split('@')[0]], ctx);
    same(v, ctx);
  });

export const LoginInput = z.strictObject({ email: emailField, password: typedPassword, remember: z.boolean() });
export const VerifyInput = z.strictObject({ code: z.string().regex(/^\d{6}$/, 'Enter all six digits.') });
export const ForgotInput = z.strictObject({ email: emailField });
export const ResetCheckInput = z.strictObject({ token });
export const ResetInput = z
  .strictObject({ token, password: z.string(), confirmPassword: z.string() })
  .superRefine((v, ctx) => {
    strong(v.password, [], ctx);
    same(v, ctx);
  });
export const ChangePasswordInput = z
  .strictObject({ currentPassword: typedPassword, password: z.string(), confirmPassword: z.string() })
  .superRefine((v, ctx) => {
    strong(v.password, [], ctx);
    same(v, ctx);
    if (v.password === v.currentPassword)
      ctx.addIssue({ code: 'custom', path: ['password'], message: 'Choose a password you are not using now.' });
  });
export const ProfileInput = z.strictObject({ fullName: fullNameField });
export const OnboardingInput = z.strictObject({ interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length) });

/** What the browser is told about the person who is signed in. */
export interface UserView {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  status: AccountStatus;
  createdAt: string;
  lastLoginAt: string | null;
  /** Changes with each new picture. Null when there is none. */
  avatar: string | null;
  interests: Interest[];
  /** False until the welcome steps were finished or skipped. */
  onboarded: boolean;
}

export interface SessionView {
  id: string;
  /** Such as "Chrome on Windows". */
  device: string;
  phone: boolean;
  /** The network it was last used from, with the last part hidden. */
  network: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  current: boolean;
}

/** Where a new account waits for its code. */
export interface PendingView {
  /** Partly hidden, such as a•••@example.com */
  email: string;
  /** Seconds until another code can be sent. */
  resendIn: number;
  /** Seconds until the last code stops working. 0 when there is none. */
  expiresIn: number;
}

/** Every reason the server gives for saying no. The app decides what to do by these, never by the text. */
export type ErrorCode =
  | 'INVALID_INPUT'
  | 'EMAIL_TAKEN'
  | 'WRONG_CREDENTIALS'
  | 'EMAIL_UNVERIFIED'
  | 'ACCOUNT_SUSPENDED'
  | 'NOT_SIGNED_IN'
  | 'NOT_ALLOWED'
  | 'BAD_ORIGIN'
  | 'BAD_CSRF'
  | 'NO_VERIFICATION'
  | 'CODE_WRONG'
  | 'CODE_EXPIRED'
  | 'CODE_LOCKED'
  | 'RESEND_WAIT'
  | 'RESET_INVALID'
  | 'EMAIL_FAILED'
  | 'TOO_MANY'
  | 'TOO_LARGE'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'SERVER_ERROR';

export interface ApiFailure {
  error: {
    code: ErrorCode;
    message: string;
    /** A message for each field that is wrong. */
    fields?: Record<string, string>;
    /** Seconds to wait before trying again. */
    retryAfter?: number;
    /** Wrong guesses left for a code. */
    left?: number;
  };
}
