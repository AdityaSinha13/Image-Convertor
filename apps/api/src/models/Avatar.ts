import { model, Schema } from 'mongoose';

/* Profile pictures only: 256 pixels, at most 100 KB. Project images go to object storage when that arrives. */
const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['image/png', 'image/jpeg', 'image/webp'], required: true },
  data: { type: Buffer, required: true },
});
schema.index({ userId: 1 }, { unique: true });

export const AvatarModel = model('Avatar', schema);
