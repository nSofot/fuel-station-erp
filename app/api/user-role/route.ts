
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
// GET USER ROLES
// GET /api/user-role
// GET /api/user-role?search=ADMIN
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
          message: "You do not have permission to view user roles.",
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
    // 5. FETCH USER ROLES
    // --------------------------------------------------

    const roles = await prisma.userRole.findMany({
      where,

      include: {
        privileges: {
          where: {
            isDeleted: false,
          },

          select: {
            id: true,
            name: true,
            module: true,
            description: true,
          },

          orderBy: [
            {
              module: "asc",
            },
            {
              name: "asc",
            },
          ],
        },

        _count: {
          select: {
            users: true,
          },
        },
      },

      orderBy: {
        name: "asc",
      },
    });

    // --------------------------------------------------
    // 6. FORMAT RESPONSE
    // --------------------------------------------------

    const formattedRoles = roles.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description,

      isDeleted: role.isDeleted,

      privileges: role.privileges,

      privilegeCount: role.privileges.length,

      userCount: role._count.users,

      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    }));

    // --------------------------------------------------
    // 7. SUCCESS RESPONSE
    // --------------------------------------------------

    return NextResponse.json(
      {
        success: true,
        message: "User roles retrieved successfully.",

        data: formattedRoles,

        totalCount: formattedRoles.length,
      },
      { status: 200 }
    );

  } catch (error) {
    // --------------------------------------------------
    // 8. ERROR HANDLING
    // --------------------------------------------------

    console.error("GET USER ROLES ERROR:", error);

    if (error instanceof Error) {
      console.error("ERROR MESSAGE:", error.message);
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve user roles.",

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
