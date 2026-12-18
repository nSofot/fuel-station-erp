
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
    name: z.string()
      .trim()
      .min(3, "Name must contain at least 3 characters.")
      .max(100, "Name cannot exceed 100 characters.")
      .optional(),

    username: z.string()
      .trim()
      .min(3, "Username must contain at least 3 characters.")
      .max(30, "Username cannot exceed 30 characters.")
      .optional(),

    email: z.email("Please provide a valid email address.")
      .trim()
      .toLowerCase()
      .optional()
      .or(z.literal("")),

    phone: z.string()
      .trim()
      .regex(
        /^(\+94|0)?7[0-9]{8}$/,
        "Please provide a valid Sri Lankan mobile number."
      )
      .optional()
      .or(z.literal("")),

    profileImage: z.url("Please provide a valid profile image URL.")
      .max(2048, "Profile image URL is too long.")
      .optional()
      .or(z.literal("")),

    // Administrative fields
    status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]).optional(),

    // Arrays of database IDs (UUIDs)
    roles: z.array(z.uuid("Invalid role ID.")).optional(),

    privileges: z.array(z.uuid("Invalid privilege ID.")).optional(),
  })
  .strict()
  .refine(
    (data) =>
      Object.keys(data).some(
        (key) => data[key as keyof typeof data] !== undefined
      ),
    {
      message: "At least one field must be provided for updating.",
    }
  );

export type UserUpdateByAdminRequest = z.infer<
  typeof UserUpdateByAdminRequestSchema
>;
