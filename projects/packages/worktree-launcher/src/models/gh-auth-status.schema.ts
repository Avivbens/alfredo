import { z } from 'zod';

export const ghAccountSchema = z.object({
  host: z.string(),
  login: z.string(),
  active: z.boolean(),
  token: z.string(),
});
export type GhAccount = z.infer<typeof ghAccountSchema>;

export const ghAuthStatusSchema = z.object({ hosts: z.record(z.string(), z.array(ghAccountSchema)) });

/** No login and no token means gh's active account. */
export type GhCredential = Partial<Pick<GhAccount, 'login' | 'token'>>;
