import { z } from 'zod';

export const metadataFieldSchema = z.object({ label: z.string(), value: z.string() });
export const metadataSectionSchema = z.object({ title: z.string(), fields: z.array(metadataFieldSchema) });

export type MetadataField = z.infer<typeof metadataFieldSchema>;
export type MetadataSection = z.infer<typeof metadataSectionSchema>;

const propertiesSchema = z.record(z.string(), z.unknown());

export const documentMetadataSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('pdf'), properties: propertiesSchema }),
  z.object({ kind: z.literal('image'), properties: propertiesSchema }),
  z.object({ kind: z.literal('none') }),
]);

export type DocumentMetadata = z.infer<typeof documentMetadataSchema>;
