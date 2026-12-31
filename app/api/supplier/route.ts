
import prisma from "@/lib/prisma";
import { SupplierCreateSchema, SupplierUpdateSchema } from "@/types/dto/supplierRegistrationRequest";
import { getUser, isPrivileged } from "@/utils/authentication";
import { NextRequest, NextResponse } from "next/server";
import getPaginationInfo from "@/utils/pageInfoRetrieval";
import { z } from "zod";


// --------------------------------------------------
// HELPER: CHECK AUTHENTICATION AND PRIVILEGE
// --------------------------------------------------

async function authorize(
  request: NextRequest,
  privilege: string
): Promise<
  | { authorized: false; response: NextResponse }
  | { authorized: true; response: null }
> {
  const requestedUser = await getUser(request);

  if (!requestedUser) {
    return {
      authorized: false,
      response: NextResponse.json(
        { message: "You are not logged in." },
        { status: 401 }
      ),
    };
  }

  const havePrivilege = await isPrivileged(
    request,
    privilege
  );

  if (!havePrivilege) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          message: "You do not have permission to perform this action.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    authorized: true,
    response: null,
  };
}

// --------------------------------------------------
// GET: VIEW SUPPLIERS
// GET /api/supplier
// GET /api/supplier?id=SUPPLIER_ID
// --------------------------------------------------


export async function GET(request: NextRequest) {
  
  try {
    // 1. Authentication and authorization

    const auth = await authorize(request, "suppliers:view");

    if (!auth.authorized) {
      return auth.response;
    }

    // 2. Read query parameters

    const searchParams = request.nextUrl.searchParams;

    const id = searchParams.get("id");
    const search = searchParams.get("search");
    const active = searchParams.get("isActive");

    // 3. Retrieve a specific supplier by ID

    if (id) {
      const activeSupplier = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Supplier"
        WHERE "id" = ${id} AND "isDeleted" = false
        LIMIT 1
      `;

      const supplier = activeSupplier.length
        ? await prisma.supplier.findUnique({
            where: { id },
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

      if (!supplier) {
        return NextResponse.json(
          { message: "Supplier not found." },
          { status: 404 }
        );
      }

      return NextResponse.json(
        {
          message: "Supplier retrieved successfully.",
          supplier,
        },
        { status: 200 }
      );
    }

    // 4. Pagination

    const { pageNumber, pageSize } =
      getPaginationInfo(request);

    const skip = (pageNumber - 1) * pageSize;

    // 5. Search and filtering

    const deletedSuppliers = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "Supplier" WHERE "isDeleted" = true
    `;
    const where: any = {
      id: { notIn: deletedSuppliers.map((supplier) => supplier.id) },
    };

    if (search) {
      where.OR = [
        {
          supplierCode: {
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
          contactPerson: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          phone: {
            contains: search,
          },
        },
        {
          email: {
            contains: search,
            mode: "insensitive",
          },
        },
      ];
    }

    if (active === "true") {
      where.isActive = true;
    } else if (active === "false") {
      where.isActive = false;
    }

    // 6. Retrieve suppliers with pagination

    const [suppliers, totalCount] = await Promise.all([
      prisma.supplier.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [
          { isPrimary: "desc" },
          { name: "asc" },
        ],
        include: {
          _count: {
            select: {
              purchaseOrders: true,
              deliveries: true,
              payments: true,
            },
          },
        },
      }),

      prisma.supplier.count({
        where,
      }),
    ]);

    // 7. Return response

    return NextResponse.json(
      {
        message: "Suppliers retrieved successfully.",
        suppliers,
        pagination: {
          pageNumber,
          pageSize,
          totalCount,
          totalPages: Math.ceil(totalCount / pageSize),
        },
      },
      { status: 200 }
    );

  } catch (error) {
    // console.error("GET Supplier Error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve suppliers." },
      { status: 500 }
    );
  }
}


// --------------------------------------------------
// POST: CREATE SUPPLIER
// POST /api/supplier
// --------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    // 1. Authentication and authorization

    const auth = await authorize(request, "suppliers:add");

    if (!auth.authorized) {
      return auth.response;
    }

    // 2. Read request body

    const body = await request.json();

    // 3. Validate request body

    const validation = SupplierCreateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Invalid supplier information.",
          errors: z.flattenError(validation.error),
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    // 4. Normalize values

    const supplierData = {
      ...data,
      supplierCode: data.supplierCode.toUpperCase(),
      email: data.email
        ? data.email.toLowerCase()
        : null,
      contactPerson: data.contactPerson || null,
      phone: data.phone || null,
      address: data.address || null,
    };

    // 5. Check duplicate supplier code

    const existingSupplier = await prisma.supplier.findUnique({
      where: {
        supplierCode: supplierData.supplierCode,
      },
    });

    if (existingSupplier) {
      const deletedState = await prisma.$queryRaw<Array<{ isDeleted: boolean }>>`
        SELECT "isDeleted" FROM "Supplier" WHERE "id" = ${existingSupplier.id}
      `;

      if (deletedState[0]?.isDeleted) {
        const restoredSupplier = await prisma.$transaction(async (tx) => {
          if (supplierData.isPrimary) {
            await tx.supplier.updateMany({
              where: { isPrimary: true },
              data: { isPrimary: false },
            });
          }

          await tx.$executeRaw`
            UPDATE "Supplier"
            SET "isDeleted" = false
            WHERE "id" = ${existingSupplier.id}
          `;

          return tx.supplier.update({
            where: { id: existingSupplier.id },
            data: supplierData,
          });
        });

        return NextResponse.json(
          {
            message: "A deleted supplier with this code was restored and updated.",
            supplier: restoredSupplier,
          },
          { status: 200 }
        );
      }

      return NextResponse.json(
        { message: "Supplier code already exists." },
        { status: 409 }
      );
    }

    // 6. Create supplier
    // If this is the primary supplier, unset the previous primary.

    const supplier = await prisma.$transaction(async (tx) => {
      if (supplierData.isPrimary) {
        await tx.supplier.updateMany({
          where: {
            isPrimary: true,
          },
          data: {
            isPrimary: false,
          },
        });
      }

      return tx.supplier.create({
        data: supplierData,
      });
    });

    return NextResponse.json(
      {
        message: "Supplier created successfully.",
        supplier,
      },
      { status: 201 }
    );

  } catch (error: any) {
    console.error("POST Supplier Error:", error);

    if (error.code === "P2002") {
      return NextResponse.json(
        { message: "Supplier code already exists." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { message: "Failed to create supplier." },
      { status: 500 }
    );
  }
}

// --------------------------------------------------
// PUT: UPDATE SUPPLIER
// PUT /api/supplier?id=SUPPLIER_ID
// --------------------------------------------------

export async function PUT(request: NextRequest) {
  try {
    // 1. Authentication and authorization

    const auth = await authorize(request, "suppliers:edit");

    if (!auth.authorized) {
      return auth.response;
    }

    // 2. Get supplier ID

    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { message: "Supplier ID is required." },
        { status: 400 }
      );
    }

    // 3. Check supplier existence

    const activeSupplier = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "Supplier"
      WHERE "id" = ${id} AND "isDeleted" = false
      LIMIT 1
    `;

    if (!activeSupplier.length) {
      return NextResponse.json(
        { message: "Supplier not found." },
        { status: 404 }
      );
    }

    // 4. Read request body

    const body = await request.json();

    // 5. Validate request body

    const validation = SupplierUpdateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Invalid supplier information.",
          errors: z.flattenError(validation.error),
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    // 6. Normalize values

    const updateData: any = {
      ...data,
    };

    if (data.supplierCode !== undefined) {
      updateData.supplierCode = data.supplierCode.toUpperCase();
    }

    if (data.email !== undefined) {
      updateData.email = data.email
        ? data.email.toLowerCase()
        : null;
    }

    if (data.contactPerson !== undefined) {
      updateData.contactPerson = data.contactPerson || null;
    }

    if (data.phone !== undefined) {
      updateData.phone = data.phone || null;
    }

    if (data.address !== undefined) {
      updateData.address = data.address || null;
    }

    // 7. Check duplicate supplier code

    if (updateData.supplierCode) {
      const duplicateSupplier = await prisma.supplier.findFirst({
        where: {
          supplierCode: updateData.supplierCode,
          NOT: {
            id,
          },
        },
      });

      if (duplicateSupplier) {
        return NextResponse.json(
          { message: "Supplier code already exists." },
          { status: 409 }
        );
      }
    }

    // 8. Update supplier

    const supplier = await prisma.$transaction(async (tx) => {
      // If this supplier becomes the primary supplier,
      // remove primary status from all other suppliers.

      if (data.isPrimary === true) {
        await tx.supplier.updateMany({
          where: {
            isPrimary: true,
            NOT: {
              id,
            },
          },
          data: {
            isPrimary: false,
          },
        });
      }

      return tx.supplier.update({
        where: { id },
        data: updateData,
      });
    });

    return NextResponse.json(
      {
        message: "Supplier updated successfully.",
        supplier,
      },
      { status: 200 }
    );

  } catch (error: any) {
    console.error("PUT Supplier Error:", error);

    if (error.code === "P2002") {
      return NextResponse.json(
        { message: "Supplier code already exists." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { message: "Failed to update supplier." },
      { status: 500 }
    );
  }
}

// --------------------------------------------------
// DELETE: DELETE SUPPLIER
// DELETE /api/supplier?id=SUPPLIER_ID
// --------------------------------------------------

export async function DELETE(request: NextRequest) {
  try {
    // 1. Authentication and authorization

    const auth = await authorize(request, "suppliers:delete");

    if (!auth.authorized) {
      return auth.response;
    }

    // 2. Get supplier ID

    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { message: "Supplier ID is required." },
        { status: 400 }
      );
    }

    // 3. Find an active supplier

    const updatedCount = await prisma.$executeRaw`
      UPDATE "Supplier"
      SET "isDeleted" = true, "isActive" = false, "isPrimary" = false,
          "updatedAt" = NOW()
      WHERE "id" = ${id} AND "isDeleted" = false
    `;

    if (updatedCount === 0) {
      return NextResponse.json(
        { message: "Supplier not found." },
        { status: 404 }
      );
    }

    // 4. Soft delete so purchase and payment history remains intact.
    return NextResponse.json(
      {
        message: "Supplier moved to deleted records successfully.",
      },
      { status: 200 }
    );

  } catch (error) {
    console.error("DELETE Supplier Error:", error);

    return NextResponse.json(
      { message: "Failed to delete supplier." },
      { status: 500 }
    );
  }
}
