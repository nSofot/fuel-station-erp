
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import prisma from "@/lib/prisma";
import {
  getUser,
  isPrivileged,
} from "@/utils/authentication";

export async function GET(request: NextRequest) {
  try {
    // 1. Authentication

    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return NextResponse.json(
        { message: "You are not logged in." },
        { status: 401 }
      );
    }

    // 2. Authorization

    const havePrivilege = await isPrivileged(
      request,
      "suppliers:view"
    );

    if (!havePrivilege) {
      return NextResponse.json(
        {
          message: "You do not have the privilege to view this supplier.",
        },
        { status: 403 }
      );
    }

    // 3. Get supplier ID from query parameters

    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { message: "Supplier ID is required." },
        { status: 400 }
      );
    }

    // 4. Validate supplier ID

    const validation = z.uuid().safeParse(id);

    if (!validation.success) {
      return NextResponse.json(
        { message: "Invalid supplier ID." },
        { status: 400 }
      );
    }

    // 5. Retrieve supplier by ID

    const activeSupplier = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "Supplier"
      WHERE "id" = ${validation.data} AND "isDeleted" = false
      LIMIT 1
    `;

    const supplier = activeSupplier.length
      ? await prisma.supplier.findUnique({
          where: { id: validation.data },
          include: {
            _count: {
              select: {
                purchaseOrders: true,
                deliveries: true,
                payments: true,
              },
            },
          },
        })
      : null;

    // 6. Check whether supplier exists

    if (!supplier) {
      return NextResponse.json(
        { message: "Supplier not found." },
        { status: 404 }
      );
    }

    // 7. Return supplier details

    return NextResponse.json(
      {
        message: "Supplier retrieved successfully.",
        supplier,
      },
      { status: 200 }
    );

  } catch (error) {
    console.error("GET Supplier By ID Error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve supplier." },
      { status: 500 }
    );
  }
}
