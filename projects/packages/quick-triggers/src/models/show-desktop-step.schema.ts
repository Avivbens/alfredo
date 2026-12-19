import { z } from 'zod';
import { returnTargetSchema } from './return-target.schema';

export const showDesktopStepSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('leave-full-screen'), frontAppId: returnTargetSchema.shape.appId.nullable() }),
  z.object({ kind: z.literal('return-to-app'), appId: returnTargetSchema.shape.appId }),
  z.object({ kind: z.literal('toggle') }),
]);

export type ShowDesktopStep = z.infer<typeof showDesktopStepSchema>;
