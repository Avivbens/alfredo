import { z } from 'zod';

export const screenStateSchema = z.object({
  frontAppId: z.string().nullable(),
  spaceType: z.number().nullable(),
});

export type ScreenState = z.infer<typeof screenStateSchema>;
