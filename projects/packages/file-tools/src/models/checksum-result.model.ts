import { z } from 'zod';

export const checksumResultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('hashed'), path: z.string(), hash: z.string() }),
  z.object({ kind: z.literal('skipped'), path: z.string() }),
]);

export type ChecksumResult = z.infer<typeof checksumResultSchema>;
export type HashedFile = Extract<ChecksumResult, { kind: 'hashed' }>;
