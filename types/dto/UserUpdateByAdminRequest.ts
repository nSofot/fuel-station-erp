
import { z } from "zod";

export const UserUpdateByAdminRequestSchema = z
  .object({
    // System-managed fields
    id: z.never().optional(),
    password: z.never().optional(),
    passwordHash: z.never().optional(),
    lastLogin: z.never().optional(),
    createdAt: z.never().optional(),
    updatedAt: z.never().optional(),

    // Personal information
    name: z
      .string()
      .trim()
      .min(3, "Name must contain at least 3 characters.")
      .max(100, "Name cannot exceed 100 characters.")
      .optional(),

    username: z
      .string()
      .trim()
      .min(3, "Username must contain at least 3 characters.")
      .max(30, "Username cannot exceed 30 characters.")
      .optional(),

    email: z
      .union([
        z.email("Please provide a valid email address."),
        z.literal(""),
        z.null(),
      ])
      .optional()
      .transform((value) =>
        value === "" ? null : value?.toLowerCase()
      ),

    phone: z
      .union([
        z
          .string()
          .trim()
          .regex(
            /^(\+94|0)?7[0-9]{8}$/,
            "Please provide a valid Sri Lankan mobile number."
          ),
        z.literal(""),
        z.null(),
      ])
      .optional()
      .transform((value) =>
        value === "" ? null : value
      ),

    profileImage: z
      .union([
        z.url("Please provide a valid profile image URL."),
        z.literal(""),
        z.null(),
      ])
      .optional()
      .transform((value) =>
        value === "" ? null : value
      ),

    // Administrative fields
    status: z
      .enum(["ACTIVE", "INACTIVE", "SUSPENDED"])
      .optional(),

    // Database relationships
    roles: z
      .array(z.uuid("Invalid role ID."))
      .optional(),

    privileges: z
      .array(z.uuid("Invalid privilege ID."))
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      Object.values(data).some(
        (value) => value !== undefined
      ),
    {
      message: "At least one field must be provided for updating.",
    }
  );

export type UserUpdateByAdminRequest = z.infer<
  typeof UserUpdateByAdminRequestSchema
>;
