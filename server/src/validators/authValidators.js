import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
  goal: z.string().trim().max(240).optional().default(''),
  cityRegion: z.string().trim().max(120).optional().default(''),
  acceptConsent: z
    .boolean()
    .refine((v) => v === true, 'Please acknowledge the privacy and MVP disclaimer to register.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  goal: z.string().trim().max(240).optional(),
  cityRegion: z.string().trim().max(120).optional(),
  utilizationThreshold: z.number().int().min(5).max(90).optional(),
});
