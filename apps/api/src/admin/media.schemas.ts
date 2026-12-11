import { z } from 'zod';

export const startUploadBody = z
  .object({
    kind: z.enum(['LOGO', 'COVER', 'GALLERY', 'VIDEO']),
    fileName: z.string().trim().min(1).max(255),
    contentType: z.string().trim().min(3).max(100),
    size: z.number().int().positive(),
  })
  .strict();

export const updateMediaBody = z
  .object({ alt: z.string().trim().max(200).nullable() })
  .strict()
  .transform((v) => ({ alt: v.alt ? v.alt : null }));

export const reorderMediaBody = z
  .object({
    kind: z.enum(['GALLERY', 'VIDEO']),
    ids: z.array(z.number().int().positive()).min(1).max(50),
  })
  .strict();

export type StartUpload = z.infer<typeof startUploadBody>;
export type UpdateMedia = z.infer<typeof updateMediaBody>;
export type ReorderMedia = z.infer<typeof reorderMediaBody>;
