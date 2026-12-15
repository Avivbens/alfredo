import { z } from 'zod';

export const metadataFieldSchema = z.object({ label: z.string(), value: z.string() });
export const metadataSectionSchema = z.object({ title: z.string(), fields: z.array(metadataFieldSchema) });

export type MetadataField = z.infer<typeof metadataFieldSchema>;
export type MetadataSection = z.infer<typeof metadataSectionSchema>;
