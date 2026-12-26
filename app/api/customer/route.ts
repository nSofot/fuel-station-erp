
import prisma from "@/lib/prisma";
import { getUser, isPrivileged } from "@/utils/authentication";
import { NextRequest, NextResponse } from "next/server";
import {
  CustomerCreateSchema,
  CustomerUpdateSchema,
  CustomerQuerySchema,
} from "@/types/dto/customerRequest";
import { Prisma } from "@/app/generated/prisma/client";

// --------------------------------------------------
// HELPER: ERROR RESPONSE
// --------------------------------------------------

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

// --------------------------------------------------
// GET CUSTOMERS
// GET /api/customer?pageNumber=1&pageSize=10&search=&isActive=true
// --------------------------------------------------

export async function GET(request: NextRequest) {
  try {
    // 1. Authentication
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return errorResponse("You are not logged in.", 401);
    }

    // 2. Authorization
    if (
      !(await isPrivileged(request, "customers:view")) &&
      !(await isPrivileged(request, "superadmin:access"))
    ) {
      return errorResponse(
        "You do not have permission to view customers.",
        403
      );
    }

    // 3. Query validation
    const params = Object.fromEntries(
      request.nextUrl.searchParams.entries()
    );

    const validation = CustomerQuerySchema.safeParse(params);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Invalid query parameters.",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { pageNumber, pageSize, search, isActive } =
      validation.data;

    // 4. Build filter
    const where: Prisma.CustomerWhereInput = {
      isDeleted: false,

      ...(isActive !== undefined && {
        isActive: isActive === "true",
      }),

      ...(search && {
        OR: [
          {
            customerNumber: {
              contains: search,
              mode: "insensitive",
            },
          },
          {
            name: {
              contains: search,
              mode: "insensitive",
            },
          },
          {
            businessName: {
              contains: search,
              mode: "insensitive",
            },
          },
          {
            phone: {
              contains: search,
              mode: "insensitive",
            },
          },
          {
            nicNumber: {
              contains: search,
              mode: "insensitive",
            },
          },
        ],
      }),
    };

    // 5. Pagination
    const skip = (pageNumber - 1) * pageSize;

    const [customers, totalCustomers] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: {
          createdAt: "desc",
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
      }),

      prisma.customer.count({ where }),
    ]);

    return NextResponse.json(
      {
        message: "Customers retrieved successfully.",
        data: customers,
        pagination: {
          currentPage: pageNumber,
          pageSize,
          totalItems: totalCustomers,
          totalPages: Math.ceil(totalCustomers / pageSize),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET CUSTOMERS ERROR:", error);

    return errorResponse(
      "An error occurred while retrieving customers.",
      500
    );
  }
}


// --------------------------------------------------
// CREATE CUSTOMER
// POST /api/customer
// --------------------------------------------------


export async function POST(request: NextRequest) {
  try {
    // 1. Authentication
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return errorResponse("You are not logged in.", 401);
    }

    // 2. Authorization
    if (
      !(await isPrivileged(request, "customers:create")) &&
      !(await isPrivileged(request, "superadmin:access"))
    ) {
      return errorResponse(
        "You do not have permission to create customers.",
        403
      );
    }

    // 3. Read request body
    const body = await request.json();

    // 4. Zod validation
    const validation = CustomerCreateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Validation failed.",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    // 5. Check duplicate customer number
    const existingCustomerNumber = await prisma.customer.findUnique({
      where: {
        customerNumber: data.customerNumber,
      },
      select: {
        id: true,
      },
    });

    if (existingCustomerNumber) {
      return errorResponse(
        `Customer number '${data.customerNumber}' already exists.`,
        409
      );
    }

    // 6. Check duplicate NIC number (if provided)
    if (data.nicNumber) {
      const existingNIC = await prisma.customer.findFirst({
        where: {
          nicNumber: data.nicNumber,
          isDeleted: false,
        },
        select: {
          id: true,
        },
      });

      if (existingNIC) {
        return errorResponse(
          "A customer with this NIC number already exists.",
          409
        );
      }
    }

    // 7. Check duplicate phone number
    const existingPhone = await prisma.customer.findFirst({
      where: {
        phone: data.phone,
        isDeleted: false,
      },
      select: {
        id: true,
      },
    });

    if (existingPhone) {
      return errorResponse(
        "A customer with this phone number already exists.",
        409
      );
    }

    // 8. Check duplicate email (if provided)
    const email = data.email?.trim().toLowerCase();

    if (email) {
      const existingEmail = await prisma.customer.findFirst({
        where: {
          email: {
            equals: email,
            mode: "insensitive",
          },
          isDeleted: false,
        },
        select: {
          id: true,
        },
      });

      if (existingEmail) {
        return errorResponse(
          "A customer with this email address already exists.",
          409
        );
      }
    }

    // 9. Create customer
    const customer = await prisma.customer.create({
      data: {
        ...data,
        email: email || null,
      },
    });

    // 10. Success response
    return NextResponse.json(
      {
        message: "Customer created successfully.",
        data: customer,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("CREATE CUSTOMER ERROR:", error);

    // 11. Handle Prisma duplicate constraint errors
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return errorResponse(
        "A customer with one or more of these unique values already exists.",
        409
      );
    }

    return errorResponse(
      "An error occurred while creating the customer.",
      500
    );
  }
}


// --------------------------------------------------
// UPDATE CUSTOMER
// PUT /api/customer?id=UUID
// --------------------------------------------------

export async function PUT(request: NextRequest) {
  try {
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return errorResponse("You are not logged in.", 401);
    }

    if (
      !(await isPrivileged(request, "customers:edit")) &&
      !(await isPrivileged(request, "superadmin:access"))
    ) {
      return errorResponse("You do not have permission to edit customers.", 403);
    }

    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return errorResponse("Customer ID is required.", 400);
    }

    const body = await request.json();

    const validation = CustomerUpdateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Validation failed.",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const existingCustomer = await prisma.customer.findFirst({
      where: {
        id,
        isDeleted: false,
      },
    });

    if (!existingCustomer) {
      return errorResponse("Customer not found.", 404);
    }

    const updatedCustomer = await prisma.customer.update({
      where: { id },
      data: validation.data,
    });

    return NextResponse.json(
      {
        message: "Customer updated successfully.",
        data: updatedCustomer,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("UPDATE CUSTOMER ERROR:", error);

    return errorResponse("Failed to update customer.", 500);
  }
}

// --------------------------------------------------
// DELETE CUSTOMER (SOFT DELETE)
// DELETE /api/customer?id=UUID
// --------------------------------------------------

export async function DELETE(request: NextRequest) {
  try {
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return errorResponse("You are not logged in.", 401);
    }

    if (
      !(await isPrivileged(request, "customers:delete")) &&
      !(await isPrivileged(request, "superadmin:access"))
    ) {
      return errorResponse(
        "You do not have permission to delete customers.",
        403
      );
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

    // Protect customers with financial transaction history.
    const hasTransactions =
      customer._count.sales > 0 ||
      customer._count.payments > 0 ||
      customer._count.receipts > 0;

    if (hasTransactions) {
      return errorResponse(
        "This customer has transaction history and cannot be deleted. You can deactivate the customer instead.",
        409
      );
    }

    const deletedCustomer = await prisma.customer.update({
      where: { id },
      data: {
        isDeleted: true,
        isActive: false,
      },
    });

    return NextResponse.json(
      {
        message: "Customer deleted successfully.",
        data: deletedCustomer,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE CUSTOMER ERROR:", error);

    return errorResponse("Failed to delete customer.", 500);
  }
}


// --------------------------------------------------
// GET CUSTOMER BY ID
// GET /api/customer?id=UUID
// --------------------------------------------------

export async function GET_BY_ID_PLACEHOLDER() {}
