
import prisma from "@/lib/prisma";
import { getUser, isPrivileged } from "@/utils/authentication";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    // 1. Check authentication
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return NextResponse.json(
        { message: "You are not logged in." },
        { status: 401 }
      );
    }

    // 2. Get employee ID from query parameters
    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { message: "Employee ID is required." },
        { status: 400 }
      );
    }

    // 3. Find employee
    const employee = await prisma.employee.findFirst({
      where: {
        id,
        isDeleted: false,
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

    // 4. Check employee existence
    if (!employee) {
      return NextResponse.json(
        { message: "Employee not found." },
        { status: 404 }
      );
    }

    // 5. Check whether the requesting user owns this employee profile
    const isOwnProfile = employee.userId === requestedUser.id;

    // 6. Check privilege if requesting another employee's profile
    if (!isOwnProfile) {
      const havePrivilege = await isPrivileged(
        request,
        "employees:view"
      );

      if (!havePrivilege) {
        return NextResponse.json(
          {
            message: "You do not have permission to view this employee's profile.",
          },
          { status: 403 }
        );
      }
    }

    // 7. Return employee details
    return NextResponse.json(
      {
        message: "Employee fetched successfully.",
        data: employee,
      },
      { status: 200 }
    );

  } catch (error) {
    // console.error("GET Employee By ID Error:", error);

    return NextResponse.json(
      { message: "Internal server error." },
      { status: 500 }
    );
  }
}
