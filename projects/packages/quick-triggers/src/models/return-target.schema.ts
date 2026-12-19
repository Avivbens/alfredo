import { z } from 'zod';

export const returnTargetSchema = z.object({
  appId: z.string(),
});

export type ReturnTarget = z.infer<typeof returnTargetSchema>;
