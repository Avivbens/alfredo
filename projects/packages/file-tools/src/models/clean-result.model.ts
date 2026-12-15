import { z } from 'zod';

export const cleanResultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('cleaned'), path: z.string() }),
  z.object({ kind: z.literal('skipped'), path: z.string() }),
  z.object({ kind: z.literal('failed'), path: z.string() }),
]);

export type CleanResult = z.infer<typeof cleanResultSchema>;
