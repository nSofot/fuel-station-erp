
import prisma from "@/lib/prisma";

import {
  getUser,
  isPrivileged,
} from "@/utils/authentication";

import {
  NextRequest,
  NextResponse,
} from "next/server";

// ======================================================
// GET USER PRIVILEGES
// GET /api/user-privilege
// GET /api/user-privilege?search=users
// GET /api/user-privilege?search=Employees
// ======================================================

export async function GET(request: NextRequest) {
  try {
    // --------------------------------------------------
    // 1. AUTHENTICATION
    // --------------------------------------------------

    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return NextResponse.json(
        {
          success: false,
          message: "You are not logged in.",
        },
        { status: 401 }
      );
    }

    // --------------------------------------------------
    // 2. AUTHORIZATION
    // --------------------------------------------------

    const hasPermission = await isPrivileged(
      request,
      "users:view"
    );

    if (!hasPermission) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You do not have permission to view user privileges.",
        },
        { status: 403 }
      );
    }

    // --------------------------------------------------
    // 3. QUERY PARAMETERS
    // --------------------------------------------------

    const { searchParams } = new URL(request.url);

    const search = (
      searchParams.get("search") || ""
    ).trim();

    // --------------------------------------------------
    // 4. DATABASE FILTER
    // --------------------------------------------------

    const where = {
      isDeleted: false,

      ...(search
        ? {
            OR: [
              {
                name: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                module: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                description: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
            ],
          }
        : {}),
    };

    // --------------------------------------------------
    // 5. FETCH USER PRIVILEGES
    // --------------------------------------------------

    const privileges = await prisma.userPrivilege.findMany({
      where,

      select: {
        id: true,
        name: true,
        module: true,
        description: true,
        isDeleted: true,
        createdAt: true,
        updatedAt: true,
      },

      orderBy: [
        {
          module: "asc",
        },
        {
          name: "asc",
        },
      ],
    });

    // --------------------------------------------------
    // 6. FORMAT RESPONSE
    // --------------------------------------------------

    const formattedPrivileges = privileges.map(
      (privilege) => ({
        id: privilege.id,
        name: privilege.name,
        module: privilege.module,
        description: privilege.description,

        isDeleted: privilege.isDeleted,

        createdAt: privilege.createdAt,
        updatedAt: privilege.updatedAt,
      })
    );

    // --------------------------------------------------
    // 7. SUCCESS RESPONSE
    // --------------------------------------------------

    return NextResponse.json(
      {
        success: true,
        message: "User privileges retrieved successfully.",

        data: formattedPrivileges,

        totalCount: formattedPrivileges.length,
      },
      { status: 200 }
    );

  } catch (error) {
    // --------------------------------------------------
    // 8. ERROR HANDLING
    // --------------------------------------------------

    console.error("GET USER PRIVILEGES ERROR:", error);

    if (error instanceof Error) {
      console.error("ERROR MESSAGE:", error.message);
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve user privileges.",

        error:
          process.env.NODE_ENV === "development" &&
          error instanceof Error
            ? error.message
            : undefined,
      },
      { status: 500 }
    );
  }
}
