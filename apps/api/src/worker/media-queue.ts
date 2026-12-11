export const MEDIA_QUEUE = 'media';
/** Nest injection token for the media BullMQ Queue. */
export const MEDIA_QUEUE_TOKEN = Symbol('MEDIA_QUEUE');

/** Resize one upload into public renditions. */
export interface ProcessMediaJob {
  mediaId: number;
}

/** Delete files from the buckets. */
export interface PurgeMediaJob {
  uploads: string[];
  media: string[];
}
