import { z } from 'zod';
import { roadmapDescriptionSchema, roadmapNameSchema } from '@/lib/validation';

export const importMetaSchema = z.object({
  name: roadmapNameSchema,
  description: roadmapDescriptionSchema.optional().default(''),
});

export type ImportMetaValues = z.infer<typeof importMetaSchema>;
