import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return raw.trim();
}

export const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit OTP');

export const enquirySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  phone: phoneSchema,
  village: z.string().trim().max(80).optional().or(z.literal('')),
  topic: z.string().trim().min(2, 'Please select a topic'),
  message: z.string().trim().min(5, 'Message must be at least 5 characters').max(1000),
});

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter your full name').max(80),
  village: z.string().trim().min(2, 'Enter your village name').max(80),
  mandal: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  land_acres: z.coerce.number().min(0, 'Land area cannot be negative').max(500),
  primary_crops: z.string().trim().max(200),
  preferred_language: z.enum(['te', 'en']),
});

export const bookingInputSchema = z.object({
  serviceId: z.string().uuid('Select a valid service'),
  slotId: z.string().uuid('No available slot for the chosen date and time'),
  farmerPhone: phoneSchema,
  village: z.string().trim().min(2, 'Please select your village'),
  landAcres: z.coerce
    .number()
    .min(0.5, 'Minimum land area is 0.5 acres')
    .max(10, 'Maximum land area is 10 acres'),
  preferredTime: z.string().trim().min(4, 'Please select when to come'),
});
