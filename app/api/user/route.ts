import z from "zod";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { UserRegistrationRequestSchema } from "@/types/dto/UserRegistrationRequest";
import { UserSelfUpdateRequestSchema } from "@/types/dto/UserSelfUpdateRequest";
import { UserUpdateByAdminRequestSchema } from "@/types/dto/UserUpdateByAdminRequest";
import { getUser, isPrivileged } from "@/utils/authentication";
import getPaginationInfo from "@/utils/pageInfoRetrieval";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/app/generated/prisma/client";

// GET request to fetch users with paginationnpm fund


export async function GET(request: NextRequest) {
console.log("GET Users Request:", request);
  try {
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
    console.error("GET Users Error:", error);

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
  const havePrivilege =
    (await isPrivileged(request, "users:add")) ||
    (await isPrivileged(request, "superadmin:access"));

  if (!havePrivilege) {
    return NextResponse.json(
      {
        message: "You do not have the privilege to view users",
      },
      {
        status: 403,
      },
    );
  }

  try {
    // Get request body
    const body = await request.json();

    // Validate request body using Zod
    const parsedBody = UserRegistrationRequestSchema.parse(body);

    // Check whether username, email or phone already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { username: parsedBody.username },

          ...(parsedBody.phone ? [{ phone: parsedBody.phone }] : []),

          ...(parsedBody.email ? [{ email: parsedBody.email }] : []),
        ],
      },
    });

    // Handle duplicate records
    if (existingUser) {
      if (existingUser.username === parsedBody.username) {
        return NextResponse.json(
          {
            message: "Username already exists",
          },
          {
            status: 409,
          },
        );
      }

      if (parsedBody.phone && existingUser.phone === parsedBody.phone) {
        return NextResponse.json(
          {
            message: "Phone number already exists",
          },
          {
            status: 409,
          },
        );
      }

      if (parsedBody.email && existingUser.email === parsedBody.email) {
        return NextResponse.json(
          {
            message: "Email already exists",
          },
          {
            status: 409,
          },
        );
      }
    }

    // Hash password
    const passwordHash = await bcrypt.hash(parsedBody.password, 12);

    // Create new user
    await prisma.user.create({
      data: {
        email: parsedBody.email,
        name: parsedBody.name,
        username: parsedBody.username,
        passwordHash: passwordHash,
        phone: parsedBody.phone,
      },
    });

    // Return success response
    return NextResponse.json(
      {
        message: "User created successfully",
      },
      {
        status: 201,
      },
    );
  } catch (error) {
    // Handle Zod validation errors
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          message: error.issues[0]?.message ?? "Invalid input",
        },
        {
          status: 400,
        },
      );
    }

    // Handle Prisma unique constraint errors
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const field = error.meta?.target;

      return NextResponse.json(
        {
          message: "Username, email or phone number already exists",
          field: field,
        },
        {
          status: 409,
        },
      );
    }

    // Log unexpected errors
    // console.error("User registration error:", error);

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

// Update user information
export async function PUT(request: NextRequest) {
  try {
    // 1. Get user ID
    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { message: "User ID is required" },
        { status: 400 },
      );
    }

    // 2. Check authentication
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return NextResponse.json(
        { message: "You are not logged in" },
        { status: 401 },
      );
    }

    // 3. Check admin privilege
    const havePrivilege = await isPrivileged(request, "users:edit");

    // 4. Prevent normal users from editing other users
    if (requestedUser.id !== id && !havePrivilege) {
      return NextResponse.json(
        {
          message: "You do not have permission to edit this user",
        },
        { status: 403 },
      );
    }

    // 5. Check whether target user exists and is not deleted
    const user = await prisma.user.findFirst({
      where: {
        id: id,
        isDeleted: false,
      },
    });

    if (!user) {
      return NextResponse.json(
        { message: "User not found or has been deleted" },
        { status: 404 },
      );
    }

    // 6. Validate request body
    const body = await request.json();

    const parsedBody = havePrivilege
      ? UserUpdateByAdminRequestSchema.parse(body)
      : UserSelfUpdateRequestSchema.parse(body);

    // 7. Check duplicate username, email and phone
    const duplicateConditions = [
      ...(parsedBody.username ? [{ username: parsedBody.username }] : []),

      ...(parsedBody.email ? [{ email: parsedBody.email }] : []),

      ...(parsedBody.phone ? [{ phone: parsedBody.phone }] : []),
    ];

    if (duplicateConditions.length > 0) {
      const existingUser = await prisma.user.findFirst({
        where: {
          id: { not: id },
          isDeleted: false,
          OR: duplicateConditions,
        },
      });

      if (existingUser) {
        if (
          parsedBody.username &&
          existingUser.username === parsedBody.username
        ) {
          return NextResponse.json(
            { message: "Username already exists" },
            { status: 409 },
          );
        }

        if (parsedBody.email && existingUser.email === parsedBody.email) {
          return NextResponse.json(
            { message: "Email already exists" },
            { status: 409 },
          );
        }

        if (parsedBody.phone && existingUser.phone === parsedBody.phone) {
          return NextResponse.json(
            { message: "Phone number already exists" },
            { status: 409 },
          );
        }
      }
    }

    // 8. Prepare personal information updates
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

    // 9. Admin-only updates
    if (havePrivilege) {
      // Update account status
      if (parsedBody.status !== undefined) {
        updateData.status = parsedBody.status;
      }

      // Update assigned roles
      if (parsedBody.roles !== undefined) {
        updateData.roles = {
          set: parsedBody.roles.map((roleId) => ({
            id: roleId,
          })),
        };
      }

      // Update assigned privileges
      if (parsedBody.privileges !== undefined) {
        updateData.privileges = {
          set: parsedBody.privileges.map((privilegeId) => ({
            id: privilegeId,
          })),
        };
      }
    }

    // 10. Update only non-deleted users
    const updateResult = await prisma.user.updateMany({
      where: {
        id: id,
        isDeleted: false,
      },
      data: updateData,
    });

    // 11. Check whether update was successful
    if (updateResult.count === 0) {
      return NextResponse.json(
        { message: "User not found or has been deleted" },
        { status: 404 },
      );
    }

    // 12. Retrieve updated user
    const updatedUser = await prisma.user.findUnique({
      where: {
        id: id,
      },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        phone: true,
        profileImage: true,
        status: true,
        roles: true,
        privileges: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // 13. Return updated user
    return NextResponse.json(
      {
        message: "User updated successfully",
        data: updatedUser,
      },
      { status: 200 },
    );
  } catch (error) {
    // Zod validation errors
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          message: error.issues[0]?.message ?? "Invalid input",
          errors: error.issues,
        },
        { status: 400 },
      );
    }

    // Prisma unique constraint errors
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          message: "Username, email or phone number already exists",
          field: error.meta?.target,
        },
        { status: 409 },
      );
    }

    // Missing related records
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        {
          message: "User, role or privilege record not found",
        },
        { status: 404 },
      );
    }

    console.error("User update error:", error);

    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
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
