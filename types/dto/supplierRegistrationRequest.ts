import { z } from "zod";

// --------------------------------------------------
// SUPPLIER CREATE SCHEMA
// --------------------------------------------------

export const SupplierCreateSchema = z.object({
  supplierCode: z
    .string()
    .trim()
    .min(1, "Supplier code is required.")
    .max(30, "Supplier code cannot exceed 30 characters."),

  name: z
    .string()
    .trim()
    .min(1, "Supplier name is required.")
    .max(150, "Supplier name cannot exceed 150 characters."),

  contactPerson: z.string().trim().max(150).nullable().optional(),

  phone: z.string().trim().max(20).nullable().optional(),

  email: z
    .string()
    .trim()
    .email("Invalid email address.")
    .max(150)
    .nullable()
    .optional(),

  address: z.string().trim().max(500).nullable().optional(),

  isPrimary: z.boolean().optional().default(false),

  isActive: z.boolean().optional().default(true),
});

// --------------------------------------------------
// SUPPLIER UPDATE SCHEMA
// --------------------------------------------------

export const SupplierUpdateSchema = SupplierCreateSchema
  .omit({
    isPrimary: true,
    isActive: true,
  })
  .extend({
    isPrimary: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update.",
  });

// --------------------------------------------------
// TYPESCRIPT TYPES
// --------------------------------------------------

export type SupplierCreateRequest = z.infer<
  typeof SupplierCreateSchema
>;

export type SupplierUpdateRequest = z.infer<
  typeof SupplierUpdateSchema
>;