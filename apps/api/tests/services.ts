/* The tests use a real MongoDB and send real emails over SMTP to a test inbox. Nothing is replaced by a stand-in. */
import type { TestProject } from 'vitest/node';
import { startMailbox } from '../../../tools/dev/mailbox.mjs';
import { startMongo } from '../../../tools/dev/mongo.mjs';

export default async function setup(project: TestProject) {
  const [mongo, mailbox] = await Promise.all([startMongo(), startMailbox({ smtp: 0, http: 0 })]);
  project.provide('mongo', mongo.uri);
  project.provide('smtp', mailbox.smtp);
  project.provide('inbox', `http://127.0.0.1:${mailbox.http}/api/letters`);
  return () => Promise.all([mongo.stop(), mailbox.stop()]);
}

declare module 'vitest' {
  interface ProvidedContext {
    mongo: string;
    smtp: number;
    inbox: string;
  }
}
