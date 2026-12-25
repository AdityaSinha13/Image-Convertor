import { z } from './zod';

/* The person's own choices, kept with their account. The lists match the app: its types fail to compile if they do not. */
export const FORMAT_NAMES = ['png', 'jpg', 'webp', 'avif', 'tiff', 'gif', 'bmp'] as const;
const colour = z.string().regex(/^#[0-9a-f]{6}$/i);
const size = z.number().int().min(0).max(30000);
const quality = z.number().int().min(1).max(100);

export const PresetSchema = z.strictObject({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(60),
  format: z.enum(FORMAT_NAMES),
  quality,
  mode: z.enum(['none', 'max', 'box']),
  w: size,
  h: size,
  fit: z.enum(['inside', 'pad', 'cover', 'stretch']),
  bg: z.union([colour, z.literal('')]),
  enlarge: z.boolean(),
  maxKB: z.number().int().min(0).max(100000),
  note: z.string().max(140),
});

export const SettingsSchema = z.strictObject({
  theme: z.enum(['system', 'light', 'dark']),
  accent: z.enum(['volt', 'indigo', 'violet', 'blue', 'teal', 'rose', 'graphite']),
  format: z.enum(FORMAT_NAMES),
  quality,
  svgSide: z.number().int().min(100).max(12000),
  naming: z.string().min(1).max(120),
  auto: z.boolean(),
  autoSave: z.boolean(),
  saveAs: z.enum(['zip', 'files']),
  bg: colour,
  keys: z.boolean(),
  presets: z.array(PresetSchema).max(100),
});
/** Only what changed is sent, so two open devices do not undo each other's other choices. */
export const SettingsInput = SettingsSchema.partial().strict();
export type AccountSettings = z.infer<typeof SettingsSchema>;
