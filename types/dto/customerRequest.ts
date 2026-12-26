
import { z } from "zod";

// --------------------------------------------------
// CUSTOMER CREATE SCHEMA
// --------------------------------------------------

export const CustomerCreateSchema = z.object({
  customerNumber: z
    .string()
    .trim()
    .min(1, "Customer number is required.")
    .max(30, "Customer number cannot exceed 30 characters."),

  name: z
    .string()
    .trim()
    .min(2, "Customer name must contain at least 2 characters.")
    .max(100, "Customer name cannot exceed 100 characters."),

  businessName: z
    .string()
    .trim()
    .max(150, "Business name cannot exceed 150 characters.")
    .optional()
    .nullable(),

  nicNumber: z
    .string()
    .trim()
    .max(20, "NIC number cannot exceed 20 characters.")
    .optional()
    .nullable(),

  tinNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(?:[0-9]{9}[A-Z]|[0-9]{9,12})$/, "Invalid TIN number.")
    .nullable()
    .optional(),

  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required.")
    .max(20, "Phone number cannot exceed 20 characters."),

  email: z
    .string()
    .trim()
    .email("Invalid email address.")
    .max(100)
    .optional()
    .nullable()
    .or(z.literal("")),

  address: z
    .string()
    .trim()
    .max(255, "Address cannot exceed 255 characters.")
    .optional()
    .nullable(),

  creditLimit: z.coerce
    .number()
    .min(0, "Credit limit cannot be negative.")
    .default(0),

  openingBalance: z.coerce
    .number()
    .min(0, "Opening balance cannot be negative.")
    .default(0),

  isActive: z.boolean().default(true),

  allowCredit: z.boolean().default(true),
});

// --------------------------------------------------
// CUSTOMER UPDATE SCHEMA
// --------------------------------------------------

export const CustomerUpdateSchema = CustomerCreateSchema
  .omit({
    customerNumber: true,
  })
  .partial();

// --------------------------------------------------
// CUSTOMER QUERY SCHEMA
// --------------------------------------------------

export const CustomerQuerySchema = z.object({
  pageNumber: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),

  search: z.string().trim().optional(),

  isActive: z.enum(["true", "false"]).optional(),
});
