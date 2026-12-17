import { z } from 'zod';

/** Alfred hands a single string down to the action script, so each row encodes its request as JSON. */
export const openProfileSchema = z.object({
  directory: z.string(),
  incognito: z.boolean(),
});

export type OpenProfile = z.infer<typeof openProfileSchema>;

export function encodeOpenProfile(request: OpenProfile): string {
  return JSON.stringify(request);
}
