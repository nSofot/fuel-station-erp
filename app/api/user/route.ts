import z from "zod";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { UserRegistrationRequestSchema } from "@/types/dto/userRegistrationRequest";
import { UserSelfUpdateRequestSchema } from "@/types/dto/userSelfUpdateRequest";
import { UserUpdateByAdminRequestSchema } from "@/types/dto/userUpdateByAdminRequest";
import { getUser, isPrivileged } from "@/utils/authentication";
import getPaginationInfo from "@/utils/pageInfoRetrieval";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/app/generated/prisma/client";


// GET request to fetch users with paginationnpm fund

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
        
    // 1. Check privilege using the name defined by the permission seed.
    const havePrivilege = await isPrivileged(request, "users:view");
    if (!havePrivilege) {
      return NextResponse.json(
        {
          message: "You do not have the privilege to view users",
        },
        { status: 403 },
      );
    }

    // 2. Get pagination information
    const params = getPaginationInfo(request);

    // 3. Define common filter
    const where = {
      isDeleted: false,
    };

    // 4. Count only non-deleted users
    const userCount = await prisma.user.count({
      where: where,
    });

    // 5. Calculate total pages
    const totalPages = Math.ceil(userCount / params.pageSize);

    // 6. Validate page number
    if (params.pageNumber > totalPages && totalPages > 0) {
      return NextResponse.json(
        {
          message: "Page number exceeds total pages",
          totalPages: totalPages,
        },
        {
          status: 400,
        },
      );
    }

    // 7. Retrieve non-deleted users
    const users = await prisma.user.findMany({
      where: where,

      skip: (params.pageNumber - 1) * params.pageSize,
      take: params.pageSize,

      select: {
        id: true,
        email: true,
        phone: true,
        name: true,
        username: true,
        roles: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        lastLogin: true,
        privileges: true,
      },

      orderBy: {
        createdAt: "desc",
      },
    });

    // 8. Return response
    return NextResponse.json(
      {
        message: "Users fetched successfully",
        data: users,
        pagination: {
          pageNumber: params.pageNumber,
          pageSize: params.pageSize,
          totalPages: totalPages,
          totalCount: userCount,
        },
      },
      {
        status: 200,
      },
    );
  } catch (error) {
    // console.error("GET Users Error:", error);

    return NextResponse.json(
      {
        message: "Internal server error",
      },
      {
        status: 500,
      },
    );
  }
}

// Create a new user

export async function POST(request: NextRequest) {
  try {
    // 1. Check authentication and authorization
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return NextResponse.json(
        { message: "You are not logged in" },
        { status: 401 },
      );
    }

    const canCreateUser =
      (await isPrivileged(request, "users:add")) ||
      (await isPrivileged(request, "superadmin:access"));

    if (!canCreateUser) {
      return NextResponse.json(
        {
          message: "You do not have permission to create users.",
        },
        { status: 403 }
      );
    }

    // 2. Read request body
    const body = await request.json();

    // 3. Validate request body
    const parsedBody = UserRegistrationRequestSchema.parse(body);

    // 4. Check duplicate role and privilege IDs
    if (
      new Set(parsedBody.roles).size !== parsedBody.roles.length ||
      new Set(parsedBody.privileges).size !== parsedBody.privileges.length
    ) {
      return NextResponse.json(
        {
          message: "Duplicate role or privilege IDs are not allowed.",
        },
        { status: 400 }
      );
    }

    // 5. Only SUPER ADMIN can assign roles and privileges
    const isSuperAdmin = await isPrivileged(
      request,
      "superadmin:access"
    );

    if (
      !isSuperAdmin &&
      (parsedBody.roles.length > 0 ||
        parsedBody.privileges.length > 0)
    ) {
      return NextResponse.json(
        {
          message:
            "Only SUPER ADMIN can assign roles and privileges.",
        },
        { status: 403 }
      );
    }

    // 6. Check duplicate username, email and phone
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { username: parsedBody.username },
          ...(parsedBody.email
            ? [{ email: parsedBody.email }]
            : []),
          ...(parsedBody.phone
            ? [{ phone: parsedBody.phone }]
            : []),
        ],
      },
    });

    if (existingUser) {
      if (existingUser.username === parsedBody.username) {
        return NextResponse.json(
          { message: "Username already exists." },
          { status: 409 }
        );
      }

      if (
        parsedBody.email &&
        existingUser.email === parsedBody.email
      ) {
        return NextResponse.json(
          { message: "Email already exists." },
          { status: 409 }
        );
      }

      if (
        parsedBody.phone &&
        existingUser.phone === parsedBody.phone
      ) {
        return NextResponse.json(
          { message: "Phone number already exists." },
          { status: 409 }
        );
      }
    }

    // 7. Validate role IDs against UserRole model
    const roles = await prisma.userRole.findMany({
      where: {
        id: {
          in: parsedBody.roles,
        },
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (roles.length !== parsedBody.roles.length) {
      return NextResponse.json(
        {
          message: "One or more role IDs are invalid.",
        },
        { status: 400 }
      );
    }

    // 8. Validate privilege IDs against UserPrivilege model
    const privileges = await prisma.userPrivilege.findMany({
      where: {
        id: {
          in: parsedBody.privileges,
        },
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (privileges.length !== parsedBody.privileges.length) {
      return NextResponse.json(
        {
          message: "One or more privilege IDs are invalid.",
        },
        { status: 400 }
      );
    }

    // 9. Hash password
    const passwordHash = await bcrypt.hash(
      parsedBody.password,
      12
    );

    // 10. Create user and assign relationships
    const newUser = await prisma.user.create({
      data: {
        name: parsedBody.name,
        username: parsedBody.username,
        email: parsedBody.email || null,
        phone: parsedBody.phone || null,
        passwordHash,
        profileImage: parsedBody.profileImage ?? null,
        status: parsedBody.status ?? "ACTIVE",

        // Assign roles
        roles: {
          connect: roles.map((role) => ({
            id: role.id,
          })),
        },

        // Assign direct privileges
        privileges: {
          connect: privileges.map((privilege) => ({
            id: privilege.id,
          })),
        },
      },

      include: {
        roles: {
          include: {
            privileges: true,
          },
        },
        privileges: true,
      },
    });

    // 11. Calculate effective privileges
    const effectivePrivileges = [
      ...new Set([
        ...newUser.privileges.map(
          (privilege) => privilege.name
        ),

        ...newUser.roles.flatMap((role) =>
          role.privileges.map(
            (privilege) => privilege.name
          )
        ),
      ]),
    ];

    // 12. Return successful response
    return NextResponse.json(
      {
        message: "User created successfully.",

        user: {
          id: newUser.id,
          name: newUser.name,
          username: newUser.username,
          email: newUser.email,
          phone: newUser.phone,
          profileImage: newUser.profileImage,
          status: newUser.status,

          roles: newUser.roles.map((role) => ({
            id: role.id,
            name: role.name,
            description: role.description,
          })),

          directPrivileges: newUser.privileges.map(
            (privilege) => ({
              id: privilege.id,
              name: privilege.name,
              module: privilege.module,
            })
          ),

          privileges: effectivePrivileges,
        },
      },
      { status: 201 }
    );

  } catch (error) {
    // 13. Handle Zod validation errors
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          message:
            error.issues[0]?.message ?? "Invalid input.",
          errors: error.issues,
        },
        { status: 400 }
      );
    }

    // 14. Handle Prisma unique constraint errors
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          message:
            "Username, email or phone number already exists.",
          field: error.meta?.target,
        },
        { status: 409 }
      );
    }

    // 15. Handle unexpected errors
    // console.error("User creation error:", error);

    return NextResponse.json(
      {
        message: "Internal server error.",
      },
      { status: 500 }
    );
  }
}


// Update user information

export async function PUT(request: NextRequest) {
  try {

    // 1. Get target user ID
    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { message: "User ID is required." },
        { status: 400 }
      );
    }

    // 2. Check authentication
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return NextResponse.json(
        { message: "You are not logged in." },
        { status: 401 }
      );
    }

    // 3. Check privileges
    const isSuperAdmin = await isPrivileged(
      request,
      "superadmin:access"
    );

    const havePrivilege =
      (await isPrivileged(request, "users:edit")) ||
      isSuperAdmin;

    // 4. Prevent unauthorized editing of other users
    if (requestedUser.id !== id && !havePrivilege) {
      return NextResponse.json(
        {
          message: "You do not have permission to edit this user.",
        },
        { status: 403 }
      );
    }

    // 5. Find target user
    const existingUser = await prisma.user.findFirst({
      where: {
        id,
        isDeleted: false,
      },
    });

    if (!existingUser) {
      return NextResponse.json(
        { message: "User not found or has been deleted." },
        { status: 404 }
      );
    }

    // 6. Read and validate request body
    const body = await request.json();

    const parsedBody = havePrivilege
      ? UserUpdateByAdminRequestSchema.parse(body)
      : UserSelfUpdateRequestSchema.parse(body);

    // 7. Only SUPER ADMIN can assign roles and privileges
    if (
      !isSuperAdmin &&
      (parsedBody.roles !== undefined ||
        parsedBody.privileges !== undefined)
    ) {
      return NextResponse.json(
        {
          message:
            "Only SUPER ADMIN can assign roles and privileges.",
        },
        { status: 403 }
      );
    }

    // 8. Check duplicate role and privilege IDs
    if (
      (parsedBody.roles !== undefined &&
        new Set(parsedBody.roles).size !== parsedBody.roles.length) ||
      (parsedBody.privileges !== undefined &&
        new Set(parsedBody.privileges).size !== parsedBody.privileges.length)
    ) {
      return NextResponse.json(
        {
          message: "Duplicate role or privilege IDs are not allowed.",
        },
        { status: 400 }
      );
    }

    // 9. Check duplicate username, email and phone
    const duplicateConditions = [
      ...(parsedBody.username
        ? [{ username: parsedBody.username }]
        : []),

      ...(parsedBody.email
        ? [{ email: parsedBody.email }]
        : []),

      ...(parsedBody.phone
        ? [{ phone: parsedBody.phone }]
        : []),
    ];

    if (duplicateConditions.length > 0) {
      const duplicateUser = await prisma.user.findFirst({
        where: {
          id: { not: id },
          isDeleted: false,
          OR: duplicateConditions,
        },
      });

      if (duplicateUser) {
        if (
          parsedBody.username &&
          duplicateUser.username === parsedBody.username
        ) {
          return NextResponse.json(
            { message: "Username already exists." },
            { status: 409 }
          );
        }

        if (
          parsedBody.email &&
          duplicateUser.email === parsedBody.email
        ) {
          return NextResponse.json(
            { message: "Email already exists." },
            { status: 409 }
          );
        }

        if (
          parsedBody.phone &&
          duplicateUser.phone === parsedBody.phone
        ) {
          return NextResponse.json(
            { message: "Phone number already exists." },
            { status: 409 }
          );
        }
      }
    }

    // 10. Validate role IDs
    if (parsedBody.roles !== undefined) {
      const existingRoles = await prisma.userRole.findMany({
        where: {
          id: {
            in: parsedBody.roles,
          },
        },
        select: {
          id: true,
        },
      });

      if (existingRoles.length !== parsedBody.roles.length) {
        return NextResponse.json(
          { message: "One or more role IDs are invalid." },
          { status: 400 }
        );
      }
    }

    // 11. Validate privilege IDs
    if (parsedBody.privileges !== undefined) {
      const existingPrivileges =
        await prisma.userPrivilege.findMany({
          where: {
            id: {
              in: parsedBody.privileges,
            },
          },
          select: {
            id: true,
          },
        });

      if (
        existingPrivileges.length !== parsedBody.privileges.length
      ) {
        return NextResponse.json(
          {
            message: "One or more privilege IDs are invalid.",
          },
          { status: 400 }
        );
      }
    }

    // 12. Prepare update data
    const updateData: Prisma.UserUpdateInput = {
      ...(parsedBody.name !== undefined && {
        name: parsedBody.name,
      }),

      ...(parsedBody.username !== undefined && {
        username: parsedBody.username,
      }),

      ...(parsedBody.email !== undefined && {
        email: parsedBody.email || null,
      }),

      ...(parsedBody.phone !== undefined && {
        phone: parsedBody.phone || null,
      }),

      ...(parsedBody.profileImage !== undefined && {
        profileImage: parsedBody.profileImage || null,
      }),
    };

    // 13. Admin-only fields
    if (havePrivilege) {
      if (parsedBody.status !== undefined) {
        updateData.status = parsedBody.status;
      }
    }

    // 14. SUPER ADMIN-only relationship updates
    if (isSuperAdmin) {
      if (parsedBody.roles !== undefined) {
        updateData.roles = {
          set: parsedBody.roles.map((roleId) => ({
            id: roleId,
          })),
        };
      }

      if (parsedBody.privileges !== undefined) {
        updateData.privileges = {
          set: parsedBody.privileges.map((privilegeId) => ({
            id: privilegeId,
          })),
        };
      }
    }

    // 15. Update user and relationships
    const updatedUser = await prisma.user.update({
      where: {
        id,
        isDeleted: false,
      },

      data: updateData,

      include: {
        roles: {
          include: {
            privileges: true,
          },
        },
        privileges: true,
      },
    });

    // 16. Calculate effective privileges
    const effectivePrivileges = [
      ...new Set([
        ...updatedUser.privileges.map(
          (privilege) => privilege.name
        ),

        ...updatedUser.roles.flatMap((role) =>
          role.privileges.map(
            (privilege) => privilege.name
          )
        ),
      ]),
    ];

    // 17. Return updated user
    return NextResponse.json(
      {
        message: "User updated successfully.",

        data: {
          id: updatedUser.id,
          name: updatedUser.name,
          username: updatedUser.username,
          email: updatedUser.email,
          phone: updatedUser.phone,
          profileImage: updatedUser.profileImage,
          status: updatedUser.status,

          roles: updatedUser.roles.map((role) => ({
            id: role.id,
            name: role.name,
            description: role.description,
          })),

          directPrivileges: updatedUser.privileges.map(
            (privilege) => ({
              id: privilege.id,
              name: privilege.name,
              module: privilege.module,
            })
          ),

          privileges: effectivePrivileges,

          createdAt: updatedUser.createdAt,
          updatedAt: updatedUser.updatedAt,
        },
      },
      { status: 200 }
    );

  } catch (error) {
    // 18. Zod validation errors
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          message:
            error.issues[0]?.message ?? "Invalid input.",
          errors: error.issues,
        },
        { status: 400 }
      );
    }

    // 19. Prisma unique constraint errors
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          message:
            "Username, email or phone number already exists.",
          field: error.meta?.target,
        },
        { status: 409 }
      );
    }

    // 20. Missing records
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        {
          message: "User, role or privilege record not found.",
        },
        { status: 404 }
      );
    }

    // 21. Unexpected errors
    // console.error("User update error:", error);

    return NextResponse.json(
      { message: "Internal server error." },
      { status: 500 }
    );
  }
}


// DELETE user

export async function DELETE(request: NextRequest) {
  try {
    // 1. Check authentication
    const requestedUser = await getUser(request);

    if (requestedUser == null) {
      return NextResponse.json(
        {
          message: "You are not logged in",
        },
        {
          status: 401,
        },
      );
    }

    // 2. Check delete privilege
    const havePrivilege = await isPrivileged(request, "users:delete");

    if (!havePrivilege) {
      return NextResponse.json(
        {
          message: "You do not have the privilege to delete users",
        },
        {
          status: 403,
        },
      );
    }

    // 3. Get user ID from query parameters
    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          message: "User ID is required",
        },
        {
          status: 400,
        },
      );
    }

    // 4. Prevent users from deleting their own accounts
    if (requestedUser.id === id) {
      return NextResponse.json(
        {
          message: "You cannot delete your own account",
        },
        {
          status: 403,
        },
      );
    }

    // 5. Find user
    const user = await prisma.user.findUnique({
      where: {
        id: id,
      },
      select: {
        id: true,
        name: true,
        username: true,
        isDeleted: true,
      },
    });

    // 6. Check whether user exists
    if (user == null) {
      return NextResponse.json(
        {
          message: "User not found",
        },
        {
          status: 404,
        },
      );
    }

    // 7. Check whether user is already deleted
    if (user.isDeleted) {
      return NextResponse.json(
        {
          message: "User has already been deleted",
        },
        {
          status: 409,
        },
      );
    }

    // 8. Perform soft delete
    await prisma.user.update({
      where: {
        id: id,
      },
      data: {
        isDeleted: true,
      },
    });

    // 9. Return success response
    return NextResponse.json(
      {
        message: "User deleted successfully",
        data: {
          id: user.id,
          name: user.name,
          username: user.username,
          isDeleted: true,
        },
      },
      {
        status: 200,
      },
    );
  } catch (error) {
    // console.error("DELETE User Error:", error);

    return NextResponse.json(
      {
        message: "Internal server error",
      },
      {
        status: 500,
      },
    );
  }
}
