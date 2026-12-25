import type { SessionView } from '@pixelvolt/shared';
import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    /** The token itself is only ever in the person's browser. */
    tokenHash: { type: String, required: true },
    /** The token before the last renewal still works for a moment, for requests that were already on their way. */
    previousHash: { type: String },
    previousUntil: { type: Date },
    remember: { type: Boolean, required: true },
    device: { type: String, required: true },
    phone: { type: Boolean, required: true },
    network: { type: String, required: true },
    renewedAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ tokenHash: 1 }, { unique: true });
schema.index({ previousHash: 1 }, { sparse: true });
schema.index({ userId: 1, lastSeenAt: -1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type SessionDoc = HydratedDocument<InferSchemaType<typeof schema>>;
export const SessionModel = model('Session', schema);

export const viewSession = (s: SessionDoc, currentId: string): SessionView => ({
  id: s.id as string,
  device: s.device,
  phone: s.phone,
  network: s.network,
  createdAt: s.createdAt.toISOString(),
  lastSeenAt: s.lastSeenAt.toISOString(),
  expiresAt: s.expiresAt.toISOString(),
  current: s.id === currentId,
});
