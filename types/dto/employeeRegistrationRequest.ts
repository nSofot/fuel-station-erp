import { z } from "zod";

export const EmployeeRegistrationRequestSchema = z
  .object({
    // Employee full name
    fullName: z
      .string()
      .trim()
      .min(3, "Full name must contain at least 3 characters.")
      .max(100, "Full name cannot exceed 100 characters."),

    // Employee number
    employeeNumber: z
      .string()
      .trim()
      .min(2, "Employee number is required.")
      .max(30, "Employee number cannot exceed 30 characters."),

    // National Identity Card number (old and new formats)
    nicNumber: z
      .string()
      .trim()
      .regex(/^([0-9]{9}[VvXx]|[0-9]{12})$/, "Invalid Sri Lankan NIC number.")
      .nullable()
      .optional(),

    // Sri Lankan mobile phone number
    phone: z
      .string()
      .trim()
      .regex(/^(\+94|0)?7[0-9]{8}$/, "Invalid Sri Lankan mobile phone number.")
      .nullable()
      .optional(),

    // Residential address
    address: z
      .string()
      .trim()
      .max(255, "Address cannot exceed 255 characters.")
      .nullable()
      .optional(),

    // Email address
    email: z
      .string()
      .trim()
      .email("Invalid email address.")
      .max(100, "Email cannot exceed 100 characters.")
      .transform((value) => value.toLowerCase())
      .nullable()
      .optional(),

    // Employee job position
    jobPosition: z
      .string()
      .trim()
      .min(2, "Job position must contain at least 2 characters.")
      .max(100, "Job position cannot exceed 100 characters."),

    // Employee joining date
    // Employee joining date
    joiningDate: z
      .string()
      .date("Invalid joining date. Use YYYY-MM-DD.")
      .transform((value) => new Date(`${value}T00:00:00.000Z`)),

    // Employee status
    status: z
      .enum(["ACTIVE", "INACTIVE", "RESIGNED", "TERMINATED"])
      .optional()
      .default("ACTIVE"),

    // Emergency contact details
    emergencyContactName: z
      .string()
      .trim()
      .min(3, "Emergency contact name must contain at least 3 characters.")
      .max(100, "Emergency contact name cannot exceed 100 characters.")
      .nullable()
      .optional(),

    emergencyContactPhone: z
      .string()
      .trim()
      .regex(/^(\+94|0)?7[0-9]{8}$/, "Invalid emergency contact phone number.")
      .nullable()
      .optional(),

    // Basic monthly salary
    basicSalary: z
      .number()
      .min(0, "Basic salary cannot be negative.")
      .max(999999999999.99, "Basic salary exceeds the allowed limit.")
      .optional()
      .default(0),

    // Bank details
    bankName: z
      .string()
      .trim()
      .max(100, "Bank name cannot exceed 100 characters.")
      .nullable()
      .optional(),

    bankBranch: z
      .string()
      .trim()
      .max(100, "Bank branch cannot exceed 100 characters.")
      .nullable()
      .optional(),

    bankAccount: z
      .string()
      .trim()
      .max(50, "Bank account number cannot exceed 50 characters.")
      .nullable()
      .optional(),

    // Optional system user account association
    userId: z.string().uuid("Invalid user ID.").nullable().optional(),
  })
  .strict();
