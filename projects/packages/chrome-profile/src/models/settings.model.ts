import { alfredSchemas } from 'fast-alfred/schemas';
import { z } from 'zod';

export const settingsSchema = z
  .object({
    slice_amount: alfredSchemas.number().default(10),
    fuzzy_threshold: alfredSchemas.number().default(4),
  })
  .transform((env) => ({
    limit: env.slice_amount,
    /** The slider runs 0-10, while the fuzzy search takes 0-1. */
    threshold: env.fuzzy_threshold / 10,
  }));

export type Settings = z.infer<typeof settingsSchema>;
