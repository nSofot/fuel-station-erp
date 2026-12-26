
import prisma from "@/lib/prisma";
import { getUser, isPrivileged } from "@/utils/authentication";
import { NextRequest, NextResponse } from "next/server";

// --------------------------------------------------
// HELPER
// --------------------------------------------------

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

// --------------------------------------------------
// GET CUSTOMER BY ID
// GET /api/customer/byId?id=UUID
// --------------------------------------------------

export async function GET(request: NextRequest) {
  try {
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return errorResponse("You are not logged in.", 401);
    }

    if (
      !(await isPrivileged(request, "customers:view")) &&
      !(await isPrivileged(request, "superadmin:access"))
    ) {
      return errorResponse("Permission denied.", 403);
    }

    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return errorResponse("Customer ID is required.", 400);
    }

    const customer = await prisma.customer.findFirst({
      where: {
        id,
        isDeleted: false,
      },
      include: {
        _count: {
          select: {
            sales: true,
            payments: true,
            receipts: true,
          },
        },
      },
    });

    if (!customer) {
      return errorResponse("Customer not found.", 404);
    }

    return NextResponse.json(
      {
        message: "Customer retrieved successfully.",
        data: customer,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET CUSTOMER ERROR:", error);

    return errorResponse("Failed to retrieve customer.", 500);
  }
}
