import { z } from 'zod';

export const profileInfoSchema = z.object({
  name: z.string(),
  gaia_name: z.string().default(''),
  user_name: z.string().default(''),
  hosted_domain: z.string().default(''),
  active_time: z.number().default(0),
});

export type ProfileInfo = z.infer<typeof profileInfoSchema>;

export const localStateSchema = z.object({
  profile: z.object({
    info_cache: z.record(z.string(), profileInfoSchema),
  }),
});
