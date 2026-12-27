import { alfredSchemas } from 'fast-alfred/schemas';
import { homedir } from 'node:os';
import { z } from 'zod';

function expandHome(path: string): string {
  if (!path.startsWith('~/')) {
    return path;
  }

  return `${homedir()}${path.slice(1)}`;
}

export const settingsSchema = z.object({
  hide_file_names: alfredSchemas.checkbox().default(false),
  signing_certificate: z.string().default('').transform(expandHome),
  check_revocation: alfredSchemas.checkbox().default(true),
});

export type Settings = z.infer<typeof settingsSchema>;
