import { z } from "zod";

export const EmployeeUpdateRequestSchema = z
  .object({
    // Employee number
    employeeNumber: z
      .string()
      .trim()
      .min(2, "Employee number must contain at least 2 characters.")
      .max(30, "Employee number cannot exceed 30 characters.")
      .optional(),

    // Employee full name
    fullName: z
      .string()
      .trim()
      .min(3, "Full name must contain at least 3 characters.")
      .max(100, "Full name cannot exceed 100 characters.")
      .optional(),

    // Sri Lankan NIC number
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

    // Job position
    jobPosition: z
      .string()
      .trim()
      .min(2, "Job position must contain at least 2 characters.")
      .max(100, "Job position cannot exceed 100 characters.")
      .optional(),

    // Joining date
    joiningDate: z
      .string()
      .date("Invalid joining date. Use YYYY-MM-DD.")
      .optional(),

    // Employee status
    status: z
      .enum(["ACTIVE", "INACTIVE", "RESIGNED", "TERMINATED"])
      .optional(),

    // Emergency contact name
    emergencyContactName: z
      .string()
      .trim()
      .min(3, "Emergency contact name must contain at least 3 characters.")
      .max(100, "Emergency contact name cannot exceed 100 characters.")
      .nullable()
      .optional(),

    // Emergency contact phone
    emergencyContactPhone: z
      .string()
      .trim()
      .regex(/^(\+94|0)?7[0-9]{8}$/, "Invalid emergency contact phone number.")
      .nullable()
      .optional(),

    // Basic salary
    basicSalary: z
      .number()
      .min(0, "Basic salary cannot be negative.")
      .max(999999999999.99, "Basic salary exceeds the allowed limit.")
      .optional(),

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

    // Optional system user association
    userId: z.string().uuid("Invalid user ID.").nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for updating.",
  });
