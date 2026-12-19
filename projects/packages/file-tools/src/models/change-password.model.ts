import { z } from 'zod';

export const lockedFormatSchema = z.enum(['zip', 'pdf']);

export type LockedFormat = z.infer<typeof lockedFormatSchema>;

export const changeResultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('changed'), path: z.string(), destination: z.string() }),
  z.object({ kind: z.literal('not-encrypted'), path: z.string() }),
  z.object({ kind: z.literal('unsupported'), path: z.string() }),
  z.object({ kind: z.literal('failed'), path: z.string() }),
]);

export type ChangeResult = z.infer<typeof changeResultSchema>;
