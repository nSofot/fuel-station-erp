import prisma from "@/lib/prisma";
import { EmployeeRegistrationRequestSchema } from "@/types/dto/employeeRegistrationRequest";
import { EmployeeUpdateRequestSchema } from "@/types/dto/employeeUpdateRequest";
import { getUser, isPrivileged } from "@/utils/authentication";
import getPaginationInfo from "@/utils/pageInfoRetrieval";
import { NextRequest, NextResponse } from "next/server";

// GET /api/employee
export async function GET(request: NextRequest) {
  try {
    // 1. Authentication
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return NextResponse.json(
        { message: "You are not logged in" },
        { status: 401 },
      );
    }

    // 1. Check privilege
    const havePrivilege = await isPrivileged(request, "employees:view");

    if (!havePrivilege) {
      return NextResponse.json(
        {
          message: "You do not have the privilege to view employees.",
        },
        { status: 403 },
      );
    }

    // 2. Get pagination information
    const params = getPaginationInfo(request);

    // 3. Get optional query parameters
    const search = request.nextUrl.searchParams.get("search")?.trim();
    const status = request.nextUrl.searchParams.get("status");

    // 4. Define common filter
    const where = {
      isDeleted: false,

      ...(search
        ? {
            OR: [
              {
                employeeNumber: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                fullName: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                nicNumber: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                phone: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
            ],
          }
        : {}),

      ...(status
        ? {
            status: status as any,
          }
        : {}),
    };

    // 5. Count employees
    const employeeCount = await prisma.employee.count({
      where,
    });

    // 6. Calculate total pages
    const totalPages = Math.ceil(employeeCount / params.pageSize);

    // 7. Validate page number
    if (params.pageNumber > totalPages && totalPages > 0) {
      return NextResponse.json(
        {
          message: "Page number exceeds total pages.",
          totalPages,
        },
        { status: 400 },
      );
    }

    // 8. Retrieve employees
    const employees = await prisma.employee.findMany({
      where,
      skip: (params.pageNumber - 1) * params.pageSize,
      take: params.pageSize,
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        employeeNumber: true,
        fullName: true,
        nicNumber: true,
        phone: true,
        address: true,
        email: true,
        jobPosition: true,
        joiningDate: true,
        status: true,

        emergencyContactName: true,
        emergencyContactPhone: true,

        basicSalary: true,
        bankName: true,
        bankBranch: true,
        bankAccount: true,

        userId: true,

        isDeleted: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // 9. Return response
    return NextResponse.json(
      {
        message: "Employees retrieved successfully.",
        employees,
        pagination: {
          currentPage: params.pageNumber,
          pageSize: params.pageSize,
          totalEmployees: employeeCount,
          totalPages,
          hasNextPage: params.pageNumber < totalPages,
          hasPreviousPage: params.pageNumber > 1,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("GET Employees Error:", error);

    return NextResponse.json(
      {
        message: "An error occurred while retrieving employees.",
      },
      { status: 500 },
    );
  }
}

// POST /api/employee
export async function POST(request: NextRequest) {
  try {
    // 1. Authentication
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return NextResponse.json(
        { message: "You are not logged in" },
        { status: 401 },
      );
    }

    // 1. Check privilege
    const havePrivilege = await isPrivileged(request, "employees:add");

    if (!havePrivilege) {
      return NextResponse.json(
        {
          message: "You do not have the privilege to register employees.",
        },
        { status: 403 },
      );
    }

    // 2. Read request body
    const body = await request.json();

    // 3. Validate request body
    const validation = EmployeeRegistrationRequestSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Invalid employee registration data.",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = validation.data;

    // 4. Check duplicate NIC number
    if (data.nicNumber) {
      const existingNIC = await prisma.employee.findUnique({
        where: {
          nicNumber: data.nicNumber,
        },
      });

      if (existingNIC) {
        return NextResponse.json(
          {
            message: "An employee with this NIC number already exists.",
          },
          { status: 409 },
        );
      }
    }

    // 5. Check duplicate phone number
    if (data.phone) {
      const existingPhone = await prisma.employee.findUnique({
        where: {
          phone: data.phone,
        },
      });

      if (existingPhone) {
        return NextResponse.json(
          {
            message: "An employee with this phone number already exists.",
          },
          { status: 409 },
        );
      }
    }

    // 6. Validate linked system user (if provided)
    if (data.userId) {
      const existingUser = await prisma.user.findFirst({
        where: {
          id: data.userId,
          isDeleted: false,
        },
      });

      if (!existingUser) {
        return NextResponse.json(
          {
            message: "The selected system user does not exist.",
          },
          { status: 404 },
        );
      }

      const existingEmployee = await prisma.employee.findUnique({
        where: {
          userId: data.userId,
        },
      });

      if (existingEmployee) {
        return NextResponse.json(
          {
            message: "This system user is already linked to an employee.",
          },
          { status: 409 },
        );
      }
    }

    // 7. Generate employee number
    const employeeCount = await prisma.employee.count();

    const employeeNumber = `EMP${String(employeeCount + 1).padStart(4, "0")}`;

    // 8. Create employee
    const employee = await prisma.employee.create({
      data: {
        employeeNumber,

        fullName: data.fullName,
        nicNumber: data.nicNumber || null,
        phone: data.phone || null,
        address: data.address || null,
        email: data.email || null,

        jobPosition: data.jobPosition,
        joiningDate: data.joiningDate,

        emergencyContactName: data.emergencyContactName || null,
        emergencyContactPhone: data.emergencyContactPhone || null,

        basicSalary: data.basicSalary,

        bankName: data.bankName || null,
        bankBranch: data.bankBranch || null,
        bankAccount: data.bankAccount || null,

        userId: data.userId || null,
      },

      select: {
        id: true,
        employeeNumber: true,
        fullName: true,
        nicNumber: true,
        phone: true,
        address: true,
        email: true,
        jobPosition: true,
        joiningDate: true,
        status: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
        basicSalary: true,
        bankName: true,
        bankBranch: true,
        bankAccount: true,
        userId: true,
        createdAt: true,
      },
    });

    // 9. Return successful response
    return NextResponse.json(
      {
        message: "Employee registered successfully.",
        employee,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST Employee Error:", error);

    // Handle Prisma unique constraint errors
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          message:
            "An employee with the provided unique information already exists.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        message: "An error occurred while registering the employee.",
      },
      { status: 500 },
    );
  }
}

// PUT /api/employee?id=EMPLOYEE_ID
export async function PUT(request: NextRequest) {
  try {
    // 1. Authentication
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return NextResponse.json(
        { message: "You are not logged in" },
        { status: 401 },
      );
    }

    // 1. Get employee ID
    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          message: "Employee ID is required.",
        },
        { status: 400 },
      );
    }

    // 2. Check privilege
    const havePrivilege = await isPrivileged(request, "employees:edit");

    if (!havePrivilege) {
      return NextResponse.json(
        {
          message: "You do not have the privilege to edit employees.",
        },
        { status: 403 },
      );
    }

    // 3. Check whether employee exists
    const existingEmployee = await prisma.employee.findFirst({
      where: {
        id,
        isDeleted: false,
      },
    });

    if (!existingEmployee) {
      return NextResponse.json(
        {
          message: "Employee not found.",
        },
        { status: 404 },
      );
    }

    // 4. Read request body
    const body = await request.json();

    // 5. Validate request body
    const validation = EmployeeUpdateRequestSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          message: "Invalid employee update data.",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = validation.data;

    // 6. Check duplicate NIC number
    if (data.nicNumber) {
      const existingNIC = await prisma.employee.findFirst({
        where: {
          nicNumber: data.nicNumber,
          NOT: {
            id,
          },
        },
      });

      if (existingNIC) {
        return NextResponse.json(
          {
            message: "Another employee already uses this NIC number.",
          },
          { status: 409 },
        );
      }
    }

    // 7. Check duplicate phone number
    if (data.phone) {
      const existingPhone = await prisma.employee.findFirst({
        where: {
          phone: data.phone,
          NOT: {
            id,
          },
        },
      });

      if (existingPhone) {
        return NextResponse.json(
          {
            message: "Another employee already uses this phone number.",
          },
          { status: 409 },
        );
      }
    }

    // 8. Validate linked system user
    if (data.userId !== undefined && data.userId !== null) {
      const existingUser = await prisma.user.findFirst({
        where: {
          id: data.userId,
          isDeleted: false,
        },
      });

      if (!existingUser) {
        return NextResponse.json(
          {
            message: "The selected system user does not exist.",
          },
          { status: 404 },
        );
      }

      const linkedEmployee = await prisma.employee.findFirst({
        where: {
          userId: data.userId,
          NOT: {
            id,
          },
        },
      });

      if (linkedEmployee) {
        return NextResponse.json(
          {
            message: "This system user is already linked to another employee.",
          },
          { status: 409 },
        );
      }
    }

    // 9. Update employee
    const { userId, joiningDate, ...employeeFields } = data;
    const employee = await prisma.employee.update({
      where: {
        id,
      },
      data: {
        ...employeeFields,
        ...(joiningDate !== undefined && {
          joiningDate: new Date(`${joiningDate}T00:00:00.000Z`),
        }),
        ...(userId !== undefined && {
          user:
            userId === null
              ? { disconnect: true }
              : { connect: { id: userId } },
        }),
      },
      select: {
        id: true,
        employeeNumber: true,
        fullName: true,
        nicNumber: true,
        phone: true,
        address: true,
        email: true,
        jobPosition: true,
        joiningDate: true,
        status: true,

        emergencyContactName: true,
        emergencyContactPhone: true,

        basicSalary: true,
        bankName: true,
        bankBranch: true,
        bankAccount: true,

        userId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // 10. Return successful response
    return NextResponse.json(
      {
        message: "Employee updated successfully.",
        employee,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("PUT Employee Error:", error);

    // Handle Prisma unique constraint errors
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          message:
            "An employee with the provided unique information already exists.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        message: "An error occurred while updating the employee.",
      },
      { status: 500 },
    );
  }
}

// DELETE /api/employee?id=EMPLOYEE_ID
export async function DELETE(request: NextRequest) {
  try {
    // 1. Get employee ID
    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          message: "Employee ID is required.",
        },
        { status: 400 },
      );
    }

    // 1. Authentication
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return NextResponse.json(
        { message: "You are not logged in" },
        { status: 401 },
      );
    }

    // 2. Check privilege
    const havePrivilege = await isPrivileged(request, "employees:delete");

    if (!havePrivilege) {
      return NextResponse.json(
        {
          message: "You do not have the privilege to delete employees.",
        },
        { status: 403 },
      );
    }

    // 3. Check whether employee exists and is not deleted
    const existingEmployee = await prisma.employee.findFirst({
      where: {
        id,
        isDeleted: false,
      },
    });

    if (!existingEmployee) {
      return NextResponse.json(
        {
          message: "Employee not found or already deleted.",
        },
        { status: 404 },
      );
    }

    // 4. Soft delete employee
    const employee = await prisma.employee.update({
      where: {
        id,
      },
      data: {
        isDeleted: true,
      },
      select: {
        id: true,
        employeeNumber: true,
        fullName: true,
        jobPosition: true,
        status: true,
        isDeleted: true,
        updatedAt: true,
      },
    });

    // 5. Return successful response
    return NextResponse.json(
      {
        message: "Employee deleted successfully.",
        employee,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("DELETE Employee Error:", error);

    return NextResponse.json(
      {
        message: "An error occurred while deleting the employee.",
      },
      { status: 500 },
    );
  }
}
