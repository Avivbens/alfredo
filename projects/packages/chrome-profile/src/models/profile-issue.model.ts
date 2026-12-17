import { z } from 'zod';

export const profileIssueSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('no-profiles') }),
  z.object({ kind: z.literal('no-match'), term: z.string() }),
  z.object({ kind: z.literal('local-state-unreadable'), message: z.string() }),
]);

export type ProfileIssue = z.infer<typeof profileIssueSchema>;
