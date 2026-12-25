import Dexie, { type Table } from 'dexie';
import type { Inspection, Output } from '@pixelvolt/image-engine';
import type { ImageItem } from '@/stores/library';
import type { Job, QueueOptions } from '@/stores/queue';

/* A new database with its own name. Version 2.0 keeps its work in one called "pixelvolt",
   which only the tools of 2.0 open, also where they run inside this app. */
export const DB_NAME = 'pixelvolt-3';

export type ImageRow = Pick<
  ImageItem,
  'id' | 'name' | 'ext' | 'kind' | 'w' | 'h' | 'alpha' | 'note' | 'edits' | 'rev' | 'addedAt'
> &
  Pick<Inspection, 'graphic' | 'look' | 'tone'> & { position: number; fileName: string };

export type JobRow = Omit<Job, 'out'> & {
  queue: string;
  position: number;
  out: Omit<Output, 'blob'> | null;
};

export interface BlobRow {
  /** 'file:', 'thumb:', 'out:' or 'logo:' and the id it belongs to. */
  id: string;
  blob: Blob;
}

class LocalDb extends Dexie {
  images!: Table<ImageRow, string>;
  jobs!: Table<JobRow, string>;
  blobs!: Table<BlobRow, string>;
  meta!: Table<{ id: string; options: QueueOptions }, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({ images: 'id, position', jobs: 'id, queue', blobs: 'id', meta: 'id' });
  }
}

export let db = new LocalDb(DB_NAME);

/** Each account has its own database, so people who share a browser never see each other's images. */
export function openDatabaseOf(userId: string): void {
  db = new LocalDb(`${DB_NAME}-${userId}`);
}
