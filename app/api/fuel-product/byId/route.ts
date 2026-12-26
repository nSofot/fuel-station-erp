
import prisma from "@/lib/prisma";
import { getUser, isPrivileged } from "@/utils/authentication";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export async function GET(request: NextRequest) {

    try {

        // 1. Get fuel product ID
        const id = request.nextUrl.searchParams.get("id");

        if (!id) {
            return NextResponse.json(
                { message: "Fuel product ID is required" },
                { status: 400 }
            );
        }

        // 2. Validate ID
        const validation = z.uuid().safeParse(id);

        if (!validation.success) {
            return NextResponse.json(
                { message: "Invalid fuel product ID" },
                { status: 400 }
            );
        }

        // 3. Authentication
        const requestedUser = await getUser(request);

        if (!requestedUser) {
            return NextResponse.json(
                { message: "You are not logged in" },
                { status: 401 }
            );
        }

        // 4. Authorization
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

        // 5. Retrieve fuel product
        const fuelProduct = await prisma.fuelProduct.findUnique({
            where: {
                id
            }
        });

        // 6. Check whether fuel product exists
        if (!fuelProduct) {
            return NextResponse.json(
                { message: "Fuel product not found" },
                { status: 404 }
            );
        }

        // 7. Return fuel product
        return NextResponse.json(
            {
                message: "Fuel product retrieved successfully",
                fuelProduct
            },
            { status: 200 }
        );

    } catch (error) {

        console.error("GET Fuel Product By ID Error:", error);

        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );

    }

}
