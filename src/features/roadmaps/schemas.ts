import { z } from 'zod';
import {
  externalIdSchema,
  leetcodeUrlSchema,
  questionTitleSchema,
  roadmapDescriptionSchema,
  roadmapNameSchema,
  topicNameSchema,
} from '@/lib/validation';

export const createRoadmapSchema = z.object({
  name: roadmapNameSchema,
  description: roadmapDescriptionSchema.optional().default(''),
});

export const topicFormSchema = z.object({
  name: topicNameSchema,
});

export const addQuestionFormSchema = z.object({
  title: questionTitleSchema,
  url: leetcodeUrlSchema.optional().default(''),
  externalId: externalIdSchema.optional().default(''),
});

export const editQuestionFormSchema = z.object({
  title: questionTitleSchema,
  url: leetcodeUrlSchema.optional().default(''),
});
