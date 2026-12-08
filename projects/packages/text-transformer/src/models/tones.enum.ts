import { z } from 'zod';

export enum AvailableTone {
  CASUAL = 'casual',
  PROFESSIONAL = 'professional',
  FRIENDLY = 'friendly',
  HAPPY = 'happy',
  SIMPLE = 'simple',
  STE = 'ste',
  STE_REPORT = 'ste-report',
}

export const AvailableToneSchema = z.enum(AvailableTone);
