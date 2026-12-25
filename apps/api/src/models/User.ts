import { ACCOUNT_STATUSES, INTERESTS, ROLES, type AccountSettings, type UserView } from '@pixelvolt/shared';
import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const schema = new Schema(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    /** As the person typed it. Letters are sent here. */
    email: { type: String, required: true, maxlength: 254 },
    /** The form that is compared. One account for each. */
    normalizedEmail: { type: String, required: true, maxlength: 254 },
    /** Left out of every query that does not ask for it by name. */
    passwordHash: { type: String, required: true, select: false, match: /^\$argon2id\$/ },
    passwordChangedAt: { type: Date, required: true },
    avatar: { type: String, default: null },
    role: { type: String, enum: ROLES, default: 'user', required: true },
    emailVerified: { type: Boolean, default: false, required: true },
    accountStatus: { type: String, enum: ACCOUNT_STATUSES, default: 'pending_verification', required: true },
    lastLoginAt: { type: Date, default: null },
    preferences: {
      interests: { type: [{ type: String, enum: INTERESTS }], default: [] },
      /** Checked against SettingsSchema before it gets here. */
      settings: { type: Schema.Types.Mixed, default: null },
    },
    onboardedAt: { type: Date, default: null },
    terms: { version: { type: String, required: true }, acceptedAt: { type: Date, required: true } },
    /** Accounts that never confirm their address are removed. Cleared when they do. */
    removeAt: { type: Date, default: null },
  },
  { timestamps: true, minimize: false },
);
schema.index({ normalizedEmail: 1 }, { unique: true });
schema.index({ accountStatus: 1, createdAt: -1 });
schema.index({ removeAt: 1 }, { expireAfterSeconds: 0 });
schema.pre('validate', function () {
  if (this.accountStatus === 'active' && !this.emailVerified)
    this.invalidate('accountStatus', 'An account cannot be active before its address is confirmed.');
});
// Whatever turns an account into JSON, the hash stays behind
schema.set('toJSON', { transform: (_doc, out) => void delete (out as { passwordHash?: string }).passwordHash });

export type User = InferSchemaType<typeof schema>;
export type UserDoc = HydratedDocument<User>;
export const UserModel = model('User', schema);

/** The only shape in which an account leaves the server. */
export const viewUser = (u: UserDoc): UserView => ({
  id: u.id as string,
  fullName: u.fullName,
  email: u.email,
  role: u.role,
  status: u.accountStatus,
  createdAt: u.createdAt.toISOString(),
  lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
  avatar: u.avatar ?? null,
  interests: [...(u.preferences?.interests ?? [])],
  onboarded: !!u.onboardedAt,
});
export const settingsOf = (u: UserDoc): AccountSettings | null =>
  (u.preferences?.settings as AccountSettings | null) ?? null;
