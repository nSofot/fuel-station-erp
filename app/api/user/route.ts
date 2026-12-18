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


// GET request to fetch users with pagination
export async function GET(request: NextRequest) {
  const havePrivilege = await isPrivileged(request, "users:read");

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

  const params = getPaginationInfo(request);

  const userCount = await prisma.user.count(); //999

  const totalPages = Math.ceil(userCount / params.pageSize);

  if (params.pageNumber > totalPages) {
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

  const users = await prisma.user.findMany({
    skip: (params.pageNumber - 1) * params.pageSize,
    take: params.pageSize,
    select: {
      id: true,
      email: true,
      phone: true,
      name: true,
      username: true,
      passwordHash: false,
      roles: true,
      status: true,
      createdAt: true,
      lastLogin: true,
      privileges: true,
    },
  });

  return NextResponse.json({
    message: "Users fetched successfully",
    data: users,
    pagination: {
      pageNumber: params.pageNumber,
      pageSize: params.pageSize,
      totalPages: totalPages,
      totalCount: userCount,
    },
  });
}

// Create a new user
export async function POST(request: NextRequest) {

  const havePrivilege = await isPrivileged(request, "users:read");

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
        { status: 400 }
      );
    }

    // 2. Check authentication
    const requestedUser = await getUser(request);

    if (!requestedUser) {
      return NextResponse.json(
        { message: "You are not logged in" },
        { status: 401 }
      );
    }

    // 3. Check admin privilege
    const havePrivilege = await isPrivileged(
      request,
      "users:edit"
    );

    // 4. Prevent normal users from editing other users
    if (requestedUser.id !== id && !havePrivilege) {
      return NextResponse.json(
        {
          message: "You do not have permission to edit this user"
        },
        { status: 403 }
      );
    }

    // 5. Check whether target user exists
    const user = await prisma.user.findUnique({
      where: { id }
    });

    if (!user) {
      return NextResponse.json(
        { message: "User not found" },
        { status: 404 }
      );
    }

    // 6. Validate request body
    const body = await request.json();

    const parsedBody = havePrivilege
      ? UserUpdateByAdminRequestSchema.parse(body)
      : UserSelfUpdateRequestSchema.parse(body);

    // 7. Check duplicate username, email and phone
    const duplicateConditions = [
      ...(parsedBody.username
        ? [{ username: parsedBody.username }]
        : []),

      ...(parsedBody.email
        ? [{ email: parsedBody.email }]
        : []),

      ...(parsedBody.phone
        ? [{ phone: parsedBody.phone }]
        : [])
    ];

    if (duplicateConditions.length > 0) {
      const existingUser = await prisma.user.findFirst({
        where: {
          id: { not: id },
          OR: duplicateConditions
        }
      });

      if (existingUser) {
        if (
          parsedBody.username &&
          existingUser.username === parsedBody.username
        ) {
          return NextResponse.json(
            { message: "Username already exists" },
            { status: 409 }
          );
        }

        if (
          parsedBody.email &&
          existingUser.email === parsedBody.email
        ) {
          return NextResponse.json(
            { message: "Email already exists" },
            { status: 409 }
          );
        }

        if (
          parsedBody.phone &&
          existingUser.phone === parsedBody.phone
        ) {
          return NextResponse.json(
            { message: "Phone number already exists" },
            { status: 409 }
          );
        }
      }
    }

    // 8. Prepare personal information updates
    const updateData: Prisma.UserUpdateInput = {
      ...(parsedBody.name !== undefined && {
        name: parsedBody.name
      }),

      ...(parsedBody.username !== undefined && {
        username: parsedBody.username
      }),

      ...(parsedBody.email !== undefined && {
        email: parsedBody.email || null
      }),

      ...(parsedBody.phone !== undefined && {
        phone: parsedBody.phone || null
      }),

      ...(parsedBody.profileImage !== undefined && {
        profileImage: parsedBody.profileImage || null
      })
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
            id: roleId
          }))
        };
      }

      // Update assigned privileges
      if (parsedBody.privileges !== undefined) {
        updateData.privileges = {
          set: parsedBody.privileges.map((privilegeId) => ({
            id: privilegeId
          }))
        };
      }
    }

    // 10. Update user in database
    const updatedUser = await prisma.user.update({
      where: { id },
      data: updateData,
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
        updatedAt: true
      }
    });

    // 11. Return updated user
    return NextResponse.json(
      {
        message: "User updated successfully",
        data: updatedUser
      },
      { status: 200 }
    );

  } catch (error) {

    // Zod validation errors
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          message: error.issues[0]?.message ?? "Invalid input",
          errors: error.issues
        },
        { status: 400 }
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
          field: error.meta?.target
        },
        { status: 409 }
      );
    }

    // Missing user, role or privilege
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        {
          message: "User, role or privilege record not found"
        },
        { status: 404 }
      );
    }

    console.error("User update error:", error);

    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
