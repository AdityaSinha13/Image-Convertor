import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

/* One for each account that waits. A new code takes the place of the old one, so only the latest can work. */
const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  /** Ties the code to the browser that registered or signed in. The code alone is not enough. */
  ticketHash: { type: String, required: true },
  codeHash: { type: String, default: null },
  codeExpiresAt: { type: Date, default: null },
  attempts: { type: Number, default: 0 },
  sentAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true },
});
schema.index({ userId: 1 }, { unique: true });
schema.index({ ticketHash: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type VerificationDoc = HydratedDocument<InferSchemaType<typeof schema>>;
export const VerificationModel = model('VerificationToken', schema);
