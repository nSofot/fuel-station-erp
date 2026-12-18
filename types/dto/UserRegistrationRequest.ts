
import { z } from "zod";

export const UserRegistrationRequestSchema = z.object({
  // Full name
  name: z
    .string()
    .trim()
    .min(3, "Name must contain at least 3 characters.")
    .max(100, "Name cannot exceed 100 characters."),

  // Username
  username: z
    .string()
    .trim()
    .min(3, "Username must contain at least 3 characters.")
    .max(30, "Username cannot exceed 30 characters.")
    .regex(
      /^[a-zA-Z0-9_]+$/,
      "Username can only contain letters, numbers, and underscores."
    )
    .transform((value) => value.toLowerCase()),

  // Password
  password: z
    .string()
    .min(8, "Password must contain at least 8 characters.")
    .max(128, "Password cannot exceed 128 characters.")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
    .regex(/[0-9]/, "Password must contain at least one number."),

  // Email (Optional)
  email: z
    .email("Please provide a valid email address.")
    .trim()
    .toLowerCase()
    .optional()
    .or(z.literal("")),

  // Phone number (Optional)
  phone: z
    .string()
    .trim()
    .regex(
      /^(\+94|0)?7[0-9]{8}$/,
      "Please provide a valid Sri Lankan mobile number."
    )
    .optional()
    .or(z.literal("")),

  // Privileges cannot be assigned directly during registration
  privileges: z.never().optional(),

  // Roles should also be assigned through authorized backend logic
  roles: z.never().optional(),
})
.refine(
  (data) => data.email || data.phone,
  {
    message: "At least one email address or phone number is required.",
    path: ["email"],
  }
);

export type UserRegistrationRequest = z.infer<
  typeof UserRegistrationRequestSchema
>;
