// packages/shared/src/dto/auth.ts
import { z } from 'zod';
import { UserRole, UserStatus } from '../enums';

/** Greek ΑΦΜ is 9 digits; allow a little slack for non-Greek tax numbers. */
const taxId = z.string().regex(/^[0-9]{9,20}$/, 'ΑΦΜ must be 9–20 digits');

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters') // bcrypt truncates beyond 72 bytes
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a digit');

/** Spec §2 — every field the registration form must collect. */
export const RegisterSchema = z
  .object({
    username: z
      .string()
      .min(3)
      .max(50)
      .regex(/^[a-zA-Z0-9_.-]+$/, 'Only letters, digits, dot, dash and underscore'),
    password,
    confirmPassword: z.string(),
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    email: z.string().email().max(255),
    phone: z.string().min(8).max(30),
    address: z.string().min(1).max(255),
    city: z.string().min(1).max(100),
    postalCode: z.string().max(20).optional(),
    country: z.string().min(1).max(100),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    taxId,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const RefreshSchema = z.object({ refreshToken: z.string().min(1) });
export type RefreshInput = z.infer<typeof RefreshSchema>;

/** The authenticated user's own view of their account. */
export const UserProfileSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  phone: z.string(),
  address: z.string(),
  city: z.string(),
  postalCode: z.string().nullable(),
  country: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  taxId: z.string(),
  role: z.nativeEnum(UserRole),
  status: z.nativeEnum(UserStatus),
  createdAt: z.string(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const AuthTokensSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: UserProfileSchema,
});
export type AuthTokens = z.infer<typeof AuthTokensSchema>;

/** Spec §2: the page shown after a successful registration. */
export const RegistrationResultSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  status: z.literal(UserStatus.PENDING),
  message: z.string(),
});
export type RegistrationResult = z.infer<typeof RegistrationResultSchema>;

export const UsernameAvailabilitySchema = z.object({
  username: z.string(),
  available: z.boolean(),
});
export type UsernameAvailability = z.infer<typeof UsernameAvailabilitySchema>;

/** Spec §4: the admin's row in the user list, plus review audit fields. */
export const AdminUserSchema = UserProfileSchema.extend({
  reviewedAt: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  lastLoginAt: z.string().nullable(),
  organizedEventCount: z.number().int(),
  bookingCount: z.number().int(),
});
export type AdminUser = z.infer<typeof AdminUserSchema>;

export const RejectUserSchema = z.object({
  reason: z.string().min(3).max(500),
});
export type RejectUserInput = z.infer<typeof RejectUserSchema>;