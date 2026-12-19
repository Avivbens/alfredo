import { z } from 'zod';

export const lockedFormatSchema = z.enum(['zip', 'pdf']);

export type LockedFormat = z.infer<typeof lockedFormatSchema>;

export const lockedFileSchema = z.object({ path: z.string(), format: lockedFormatSchema });

export type LockedFile = z.infer<typeof lockedFileSchema>;

export const unlockedFileSchema = lockedFileSchema.extend({ oldPassword: z.string() });

export type UnlockedFile = z.infer<typeof unlockedFileSchema>;

export const changeResultSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('changed'), path: z.string(), destination: z.string() }),
  z.object({ kind: z.literal('not-encrypted'), path: z.string() }),
  z.object({ kind: z.literal('unsupported'), path: z.string() }),
  z.object({ kind: z.literal('failed'), path: z.string() }),
]);

export type ChangeResult = z.infer<typeof changeResultSchema>;

export const lockedEntrySchema = lockedFileSchema.extend({ kind: z.literal('locked') });

export type LockedEntry = z.infer<typeof lockedEntrySchema>;

export const sortedFileSchema = z.union([lockedEntrySchema, changeResultSchema]);

export type SortedFile = z.infer<typeof sortedFileSchema>;

export const selectionSchema = z.object({
  locked: z.array(lockedFileSchema),
  leftOut: z.array(changeResultSchema),
});

export type Selection = z.infer<typeof selectionSchema>;

export const unlockOutcomeSchema = z.object({
  unlocked: z.array(unlockedFileSchema),
  failed: z.array(changeResultSchema),
});

export type UnlockOutcome = z.infer<typeof unlockOutcomeSchema>;
