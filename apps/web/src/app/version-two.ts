import { ACCOUNTS } from '@/lib/edition';

// The server keeps 2.0 beside the app, behind the same sign-in
const address = (import.meta.env.VITE_V2_URL as string | undefined) || (ACCOUNTS ? '/v2/' : '');

/** Address of PixelVolt 2.0, ending in a slash. Empty when nobody has said where it is. */
export const V2_URL = address && address.replace(/\/+$/, '') + '/';
