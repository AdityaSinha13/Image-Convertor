/* A real MongoDB for this project, for computers that have none. The first start downloads it (several hundred MB). */
import { mkdirSync } from 'node:fs';
import { MongoMemoryServer } from 'mongodb-memory-server';

/** With a folder the data stays for next time. Without one it is thrown away, as tests want it. */
export async function startMongo(folder) {
  if (folder) mkdirSync(folder, { recursive: true });
  const server = await MongoMemoryServer.create({
    instance: { dbName: 'pixelvolt', ...(folder && { dbPath: folder, storageEngine: 'wiredTiger' }) },
  });
  return { uri: server.getUri('pixelvolt'), stop: () => server.stop({ doCleanup: !folder }) };
}
