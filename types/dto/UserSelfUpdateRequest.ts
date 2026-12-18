import { z } from "zod";

export const UserSelfUpdateRequestSchema = z
  .object({
    // User ID cannot be changed by the user
    id: z.never().optional(),

    // Full name
    name: z
      .string()
      .trim()
      .min(3, "Name must contain at least 3 characters.")
      .max(100, "Name cannot exceed 100 characters.")
      .optional(),

    // Username
    username: z
      .string()
      .trim()
      .min(3, "Username must contain at least 3 characters.")
      .max(30, "Username cannot exceed 30 characters.")
      .optional(),

    // Email address
    email: z
      .email("Please provide a valid email address.")
      .trim()
      .toLowerCase()
      .optional()
      .or(z.literal("")),

    // Phone number (Sri Lankan mobile number)
    phone: z
      .string()
      .trim()
      .regex(
        /^(\+94|0)?7[0-9]{8}$/,
        "Please provide a valid Sri Lankan mobile number.",
      )
      .optional()
      .or(z.literal("")),

    // Profile image URL
    profileImage: z
      .url("Please provide a valid profile image URL.")
      .max(2048, "Profile image URL is too long.")
      .optional()
      .or(z.literal("")),

    // Password must be changed through a dedicated password update endpoint
    password: z.never().optional(),
    passwordHash: z.never().optional(),

    // Role and privilege management
    role: z.never().optional(),
    roles: z.never().optional(),
    privileges: z.never().optional(),

    // Account status cannot be changed by the user
    status: z.never().optional(),

    // System-managed fields
    lastLogin: z.never().optional(),
    createdAt: z.never().optional(),
    updatedAt: z.never().optional(),
  })
  .strict()
  .refine(
    (data) =>
      Object.keys(data).some(
        (key) => data[key as keyof typeof data] !== undefined,
      ),
    {
      message: "At least one field must be provided for updating.",
    },
  );

export type UserSelfUpdateRequest = z.infer<typeof UserSelfUpdateRequestSchema>;
