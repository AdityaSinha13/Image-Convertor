import { z } from 'zod';

// Zod writes code while it runs to go faster, which the security rules of the finished site forbid
z.config({ jitless: true });
export { z };
