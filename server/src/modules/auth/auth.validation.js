import { z } from 'zod';
import { CITIES } from '../../config/constants.js';

const email = z.string().trim().email('Enter a valid email address').max(254);
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must include a letter')
  .regex(/\d/, 'Password must include a number');
const phone = z
  .string()
  .trim()
  .regex(/^(\+?977[-\s]?)?9\d{9}$/, 'Enter a valid Nepali mobile number (e.g. 98XXXXXXXX)')
  .optional()
  .or(z.literal(''));

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(80),
    email,
    password,
    phone,
    city: z.enum(CITIES).optional().or(z.literal('')),
    role: z.enum(['CUSTOMER', 'PROVIDER']),
    categoryId: z.string().uuid().optional().or(z.literal('')),
    experienceYears: z.coerce.number().int().min(0).max(60).optional(),
    bio: z.string().trim().max(1000).optional().or(z.literal(''))
  })
  .superRefine((data, ctx) => {
    if (data.role === 'PROVIDER') {
      if (!data.categoryId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['categoryId'], message: 'Select your trade category' });
      if (!data.city) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['city'], message: 'City is required for providers' });
    }
  });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(72)
});

export const verifyOtpSchema = z.object({
  email,
  purpose: z.enum(['REGISTER', 'LOGIN']),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code')
});

export const resendOtpSchema = z.object({
  email,
  purpose: z.enum(['REGISTER', 'LOGIN', 'RESET_PASSWORD'])
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  email,
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit reset code'),
  newPassword: password
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(72),
  newPassword: password
});
