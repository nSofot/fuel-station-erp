
import { z } from "zod";

export const UserRegistrationRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Name must contain at least 3 characters.")
    .max(100, "Name cannot exceed 100 characters."),

  username: z
    .string()
    .trim()
    .min(3, "Username must contain at least 3 characters.")
    .max(50, "Username cannot exceed 50 characters."),

  email: z
    .string()
    .trim()
    .email("Invalid email address.")
    .transform((value) => value.toLowerCase())
    .nullable()
    .optional(),

  phone: z
    .string()
    .trim()
    .regex(
      /^(\+94|0)?7[0-9]{8}$/,
      "Invalid Sri Lankan phone number."
    )
    .nullable()
    .optional(),

  password: z
    .string()
    .min(8, "Password must contain at least 8 characters."),

  profileImage: z.string().nullable().optional(),

  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),

  roles: z
    .array(z.string().uuid("Invalid role ID."))
    .optional()
    .default([]),

  privileges: z
    .array(z.string().uuid("Invalid privilege ID."))
    .optional()
    .default([]),
});
