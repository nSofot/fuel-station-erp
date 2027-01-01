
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

export async function PUT(request: NextRequest) {
  try {
    // ------------------------------------------
    // AUTHENTICATION
    // ------------------------------------------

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

    // ------------------------------------------
    // AUTHORIZATION
    // ------------------------------------------

    const isSuperAdmin = await isPrivileged(
      request,
      "superadmin:access"
    );

    const isAdmin = await isPrivileged(
      request,
      "users:edit"
    );

    if (!isSuperAdmin && !isAdmin) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You do not have permission to manage role privileges.",
        },
        { status: 403 }
      );
    }

    // ------------------------------------------
    // GET ROLE ID
    // ------------------------------------------

    const roleId = request.nextUrl.searchParams.get("id");

    if (!roleId) {
      return NextResponse.json(
        {
          success: false,
          message: "Role ID is required.",
        },
        { status: 400 }
      );
    }

    // ------------------------------------------
    // VALIDATE REQUEST BODY
    // ------------------------------------------

    const body = await request.json();

    const { privileges } = body;

    if (!Array.isArray(privileges)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Privileges must be an array of privilege IDs.",
        },
        { status: 400 }
      );
    }

    if (
      !privileges.every(
        (id) =>
          typeof id === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            id
          )
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "One or more privilege IDs are invalid.",
        },
        { status: 400 }
      );
    }

    // Remove duplicate IDs.
    const privilegeIds = [...new Set(privileges)];

    // ------------------------------------------
    // FIND ROLE
    // ------------------------------------------

    const existingRole = await prisma.userRole.findFirst({
      where: {
        id: roleId,
        isDeleted: false,
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (!existingRole) {
      return NextResponse.json(
        {
          success: false,
          message: "Role not found.",
        },
        { status: 404 }
      );
    }

    // ------------------------------------------
    // SUPER ADMIN PROTECTION
    // ------------------------------------------

    if (
      existingRole.name.toUpperCase() === "SUPER ADMIN" &&
      !isSuperAdmin
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Only a Super Admin can modify the Super Admin role.",
        },
        { status: 403 }
      );
    }

    // Ordinary administrators cannot assign
    // superadmin:access to other roles.
    if (!isSuperAdmin && privilegeIds.length > 0) {
      const superAdminPrivilege =
        await prisma.userPrivilege.findFirst({
          where: {
            name: "superadmin:access",
            isDeleted: false,
          },
          select: {
            id: true,
          },
        });

      if (
        superAdminPrivilege &&
        privilegeIds.includes(superAdminPrivilege.id)
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Only a Super Admin can assign superadmin:access.",
          },
          { status: 403 }
        );
      }
    }

    // ------------------------------------------
    // VALIDATE PRIVILEGE IDS
    // ------------------------------------------

    const activePrivileges =
      await prisma.userPrivilege.findMany({
        where: {
          id: {
            in: privilegeIds,
          },
          isDeleted: false,
        },
        select: {
          id: true,
          name: true,
          module: true,
        },
      });

    if (activePrivileges.length !== privilegeIds.length) {
      return NextResponse.json(
        {
          success: false,
          message:
            "One or more privileges do not exist or have been deleted.",
        },
        { status: 400 }
      );
    }

    // ------------------------------------------
    // UPDATE ROLE PRIVILEGES
    // ------------------------------------------

    const updatedRole = await prisma.userRole.update({
      where: {
        id: roleId,
      },
      data: {
        privileges: {
          set: privilegeIds.map((id) => ({
            id,
          })),
        },
      },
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
    });

    // ------------------------------------------
    // SUCCESS RESPONSE
    // ------------------------------------------

    return NextResponse.json(
      {
        success: true,
        message:
          "Role privileges updated successfully.",
        data: {
          id: updatedRole.id,
          name: updatedRole.name,
          description: updatedRole.description,
          privileges: updatedRole.privileges,
          privilegeCount:
            updatedRole.privileges.length,
          userCount: updatedRole._count.users,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "UPDATE ROLE PRIVILEGES ERROR:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update role privileges.",
      },
      { status: 500 }
    );
  }
}
