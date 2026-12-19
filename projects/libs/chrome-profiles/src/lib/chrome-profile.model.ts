import { z } from 'zod';

export const chromeProfileSchema = z.object({
  directory: z.string(),
  name: z.string(),
  accountName: z.string(),
  email: z.string(),
  organization: z.string(),
  lastActive: z.number(),
  picturePath: z.string().nullable(),
});

export type ChromeProfile = z.infer<typeof chromeProfileSchema>;

export const chromeProfilesSchema = z.array(chromeProfileSchema);
