
import prisma from "@/lib/prisma";
import { getUser, isPrivileged } from "@/utils/authentication";
import getPaginationInfo from "@/utils/pageInfoRetrieval";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { FuelProductCreateSchema } from "@/types/dto/fuelProductCreateRequest";
import { FuelProductUpdateSchema } from "@/types/dto/fuelProductUpdateRequest";


// GET /api/fuel-product
// GET /api/fuel-product?id=UUID

export async function GET(request: NextRequest) {

    try {

        // 1. Authentication
        const requestedUser = await getUser(request);

        if (!requestedUser) {
            return NextResponse.json(
                { message: "You are not logged in" },
                { status: 401 }
            );
        }

        // 2. Authorization
        const havePrivilege = await isPrivileged(
            request,
            "fuel:view"
        );

        if (!havePrivilege) {
            return NextResponse.json(
                {
                    message: "You do not have the privilege to view fuel products"
                },
                { status: 403 }
            );
        }

        // 3. Check whether a specific ID is requested
        const id = request.nextUrl.searchParams.get("id");

        if (id) {

            const fuelProduct = await prisma.fuelProduct.findFirst({
                where: {
                    id,
                    isDeleted: false
                }
            });

            if (!fuelProduct) {
                return NextResponse.json(
                    { message: "Fuel product not found" },
                    { status: 404 }
                );
            }

            return NextResponse.json(
                {
                    message: "Fuel product retrieved successfully",
                    fuelProduct
                },
                { status: 200 }
            );

        }

        // 4. Pagination
        const { pageNumber, pageSize } =
            getPaginationInfo(request);
        const skip = (pageNumber - 1) * pageSize;

        // 5. Search and filtering
        const search = request.nextUrl.searchParams.get("search");
        const status = request.nextUrl.searchParams.get("status");

        const where: any = {
            isDeleted: false
        };

        if (search) {
            where.OR = [
                {
                    code: {
                        contains: search,
                        mode: "insensitive"
                    }
                },
                {
                    name: {
                        contains: search,
                        mode: "insensitive"
                    }
                }
            ];
        }

        if (status === "ACTIVE" || status === "INACTIVE") {
            where.status = status;
        }

        // 6. Retrieve fuel products
        const [fuelProducts, totalCount] = await Promise.all([

            prisma.fuelProduct.findMany({
                where,
                skip,
                take: pageSize,
                orderBy: {
                    createdAt: "desc"
                }
            }),

            prisma.fuelProduct.count({
                where
            })

        ]);

        return NextResponse.json(
            {
                message: "Fuel products retrieved successfully",
                fuelProducts,
                pagination: {
                    pageNumber,
                    pageSize,
                    totalCount,
                    totalPages: Math.ceil(totalCount / pageSize)
                }
            },
            { status: 200 }
        );

    } catch (error) {

        console.error("GET Fuel Products Error:", error);

        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );

    }

}


// ==========================================
// 3. POST - CREATE FUEL PRODUCT
// ==========================================

// POST /api/fuel-product

export async function POST(request: NextRequest) {

    try {

        // 1. Authentication
        const requestedUser = await getUser(request);

        if (!requestedUser) {
            return NextResponse.json(
                { message: "You are not logged in" },
                { status: 401 }
            );
        }

        // 2. Authorization
        const havePrivilege = await isPrivileged(
            request,
            "fuel:manage"
        );

        if (!havePrivilege) {
            return NextResponse.json(
                {
                    message: "You do not have the privilege to create fuel products"
                },
                { status: 403 }
            );
        }

        // 3. Read request body
        const body = await request.json();

        // 4. Validate request body
        const validation = FuelProductCreateSchema.safeParse(body);

        if (!validation.success) {
            return NextResponse.json(
                {
                    message: "Validation failed",
                    errors: z.flattenError(validation.error)
                },
                { status: 400 }
            );
        }

        const data = validation.data;

        // 5. Check duplicate code
        const existingFuelProduct = await prisma.fuelProduct.findUnique({
            where: {
                code: data.code
            }
        });

        if (existingFuelProduct) {

            return NextResponse.json(
                {
                    message: "Fuel product code already exists"
                },
                { status: 409 }
            );

        }

        // 6. Create fuel product
        const fuelProduct = await prisma.fuelProduct.create({

            data: {
                code: data.code,
                name: data.name,
                description: data.description ?? null,
                status: data.status ?? "ACTIVE",

                currentSellingPrice: data.currentSellingPrice,

                currentPurchasePrice:
                    data.currentPurchasePrice ?? null

            }

        });

        return NextResponse.json(
            {
                message: "Fuel product created successfully",
                fuelProduct
            },
            { status: 201 }
        );

    } catch (error) {

        console.error("POST Fuel Product Error:", error);

        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );

    }

}


// ==========================================
// 4. PUT - UPDATE FUEL PRODUCT
// ==========================================

// PUT /api/fuel-product?id=UUID

export async function PUT(request: NextRequest) {

    try {

        // 1. Get fuel product ID
        const id = request.nextUrl.searchParams.get("id");

        if (!id) {
            return NextResponse.json(
                { message: "Fuel product ID is required" },
                { status: 400 }
            );
        }

        // 2. Authentication
        const requestedUser = await getUser(request);

        if (!requestedUser) {
            return NextResponse.json(
                { message: "You are not logged in" },
                { status: 401 }
            );
        }

        // 3. Authorization
        const havePrivilege = await isPrivileged(
            request,
            "fuel:manage"
        );

        if (!havePrivilege) {
            return NextResponse.json(
                {
                    message: "You do not have the privilege to edit fuel products"
                },
                { status: 403 }
            );
        }

        // 4. Check whether fuel product exists
        const existingFuelProduct = await prisma.fuelProduct.findFirst({
            where: {
                id,
                isDeleted: false
            }
        });

        if (!existingFuelProduct) {
            return NextResponse.json(
                { message: "Fuel product not found" },
                { status: 404 }
            );
        }

        // 5. Read request body
        const body = await request.json();

        // 6. Validate request body
        const validation = FuelProductUpdateSchema.safeParse(body);

        if (!validation.success) {
            return NextResponse.json(
                {
                    message: "Validation failed",
                    errors: z.flattenError(validation.error)
                },
                { status: 400 }
            );
        }

        const data = validation.data;

        if (Object.keys(data).length === 0) {
            return NextResponse.json(
                { message: "At least one field is required to update" },
                { status: 400 }
            );
        }

        // 7. Check duplicate code
        if (data.code) {

            const duplicateCode = await prisma.fuelProduct.findFirst({
                where: {
                    code: data.code,
                    id: {
                        not: id
                    }
                }
            });

            if (duplicateCode) {
                return NextResponse.json(
                    { message: "Fuel product code already exists" },
                    { status: 409 }
                );
            }

        }

        // 8. Update fuel product
        const updatedFuelProduct = await prisma.fuelProduct.update({

            where: {
                id
            },

            data: {
                ...data
            }

        });

        return NextResponse.json(
            {
                message: "Fuel product updated successfully",
                fuelProduct: updatedFuelProduct
            },
            { status: 200 }
        );

    } catch (error) {

        console.error("PUT Fuel Product Error:", error);

        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );

    }

}


// ==========================================
// 5. DELETE - SOFT DELETE FUEL PRODUCT
// ==========================================

// DELETE /api/fuel-product?id=UUID

export async function DELETE(request: NextRequest) {

    try {

        // 1. Get fuel product ID
        const id = request.nextUrl.searchParams.get("id");

        if (!id) {
            return NextResponse.json(
                { message: "Fuel product ID is required" },
                { status: 400 }
            );
        }

        // 2. Authentication
        const requestedUser = await getUser(request);

        if (!requestedUser) {
            return NextResponse.json(
                { message: "You are not logged in" },
                { status: 401 }
            );
        }

        // 3. Authorization
        const havePrivilege = await isPrivileged(
            request,
            "fuel:manage"
        );

        if (!havePrivilege) {
            return NextResponse.json(
                {
                    message: "You do not have the privilege to delete fuel products"
                },
                { status: 403 }
            );
        }

        // 4. Check whether fuel product exists
        const existingFuelProduct = await prisma.fuelProduct.findFirst({
            where: {
                id,
                isDeleted: false
            }
        });

        if (!existingFuelProduct) {
            return NextResponse.json(
                { message: "Fuel product not found" },
                { status: 404 }
            );
        }

        // 5. Soft delete
        const deletedFuelProduct = await prisma.fuelProduct.update({

            where: {
                id
            },

            data: {
                isDeleted: true
            }

        });

        return NextResponse.json(
            {
                message: "Fuel product deleted successfully",
                fuelProduct: deletedFuelProduct
            },
            { status: 200 }
        );

    } catch (error) {

        console.error("DELETE Fuel Product Error:", error);

        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );

    }

}
