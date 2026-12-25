export function startMongo(folder?: string): Promise<{ uri: string; stop(): Promise<unknown> }>;
