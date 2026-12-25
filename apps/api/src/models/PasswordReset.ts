import { model, Schema } from 'mongoose';

const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  tokenHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
});
// One link at a time. Asking again makes the earlier link useless.
schema.index({ userId: 1 }, { unique: true });
schema.index({ tokenHash: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PasswordResetModel = model('PasswordReset', schema);
