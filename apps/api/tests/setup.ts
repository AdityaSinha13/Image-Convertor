import { randomUUID } from 'node:crypto';
import { inject } from 'vitest';

// Read by config/environment.ts when a test first loads the server. Each file gets a database of its own.
process.env.MONGODB_URI = inject('mongo').replace('/pixelvolt', `/t-${randomUUID().slice(0, 8)}`);
// Attempts are counted in MongoDB unless a Redis is offered
process.env.REDIS_URL = process.env.TEST_REDIS_URL ?? '';
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = String(inject('smtp'));
