'use strict';
/* What PixelVolt stores, and which fields can be searched. Only indexed fields are listed; rows hold more.
   Never edit a released version. Add the next number instead, with an upgrade step if existing rows must change. */

const DB_NAME = 'pixelvolt';
const SCHEMA = [
  { version: 1,
    stores: {
      projects: 'id, name, projectType, updatedAt, lastOpenedAt, status',     // the card only, so lists open fast
      documents: 'projectId',                                                 // the editable work itself
      projectHistory: 'id, projectId, createdAt, [projectId+version]',
      assets: 'id, name, assetType, folderId, favourite, size, updatedAt, blobId, *tags',
      images: 'id, position, createdAt, blobId',                              // the open workspace
      jobs: 'id, queue, imageId, state, position',                            // converter, compressor and resizer lists
      workflows: 'id, name, updatedAt', materials: 'id, name, materialType', templates: 'id, name, category', swatches: 'id, name, kind',
      folders: 'id, name, parentId', userSettings: 'id', taskHistory: 'id, taskType, status, startedAt',
      blobs: 'id, size, createdAt',                                           // every file once, named by its content
      thumbnails: 'id, createdAt', meta: 'id',
    } },
];
const TABLES = Object.keys(SCHEMA[SCHEMA.length - 1].stores);

// The least a row needs to be usable. Used when importing a backup and when checking the database.
const isText = v => typeof v === 'string' && v.length > 0 && v.length < 400, isTime = v => Number.isFinite(v) && v >= 0, isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const ROW_OK = {
  projects: r => isText(r.id) && isText(r.name) && ['design', 'scene'].includes(r.projectType) && isTime(r.updatedAt),
  documents: r => isText(r.projectId) && isObj(r.data) && isObj(r.assets),
  projectHistory: r => isText(r.id) && isText(r.projectId) && isObj(r.snapshot) && isObj(r.assets) && isTime(r.createdAt),
  assets: r => isText(r.id) && isText(r.name) && isText(r.blobId) && Array.isArray(r.tags),
  images: r => isText(r.id) && isText(r.originalName) && isText(r.blobId), jobs: r => isText(r.id) && isText(r.queue) && isText(r.imageId),
  workflows: r => isText(r.id) && isText(r.name) && Array.isArray(r.operations), materials: r => isText(r.id) && isText(r.name) && isObj(r.properties),
  templates: r => isText(r.id) && isText(r.name) && isObj(r.configuration), swatches: r => isText(r.id) && isText(r.name) && r.data != null,
  folders: r => isText(r.id) && isText(r.name), userSettings: r => isText(r.id), taskHistory: r => isText(r.id) && isText(r.taskType), blobs: r => isText(r.id) && r.blob instanceof Blob, thumbnails: r => isText(r.id) && r.blob instanceof Blob, meta: r => isText(r.id),
};
const keyOf = t => t === 'documents' ? 'projectId' : 'id';
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
