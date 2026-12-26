// ==========================================
// 1. ZOD VALIDATION SCHEMAS
// ==========================================

import { z } from "zod";

export const FuelProductCreateSchema = z.object({

    code: z.string()
        .trim()
        .min(1, "Fuel product code is required")
        .max(50),

    name: z.string()
        .trim()
        .min(1, "Fuel product name is required")
        .max(100),

    description: z.string()
        .trim()
        .nullable()
        .optional(),

    status: z.enum(["ACTIVE", "INACTIVE"])
        .optional(),

    currentSellingPrice: z.number()
        .finite()
        .positive("Selling price must be greater than zero"),

    currentPurchasePrice: z.number()
        .finite()
        .nonnegative()
        .nullable()
        .optional()

});