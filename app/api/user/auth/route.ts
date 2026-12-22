
import prisma from "@/lib/prisma";
import { compare } from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import * as jose from "jose";

export async function POST(request: NextRequest) {
  try {
    // 1. Read request body
    const body = await request.json();

    // 2. Validate identifier
    if (
      typeof body.identifier !== "string" ||
      body.identifier.trim() === ""
    ) {
      return NextResponse.json(
        { message: "Username, phone number or email is required." },
        { status: 422 }
      );
    }

    // 3. Validate password
    if (
      typeof body.password !== "string" ||
      body.password.length === 0
    ) {
      return NextResponse.json(
        { message: "Password is required." },
        { status: 422 }
      );
    }

    const identifier = body.identifier.trim();

    // 4. Find user with roles and privileges
    const user = await prisma.user.findFirst({
      where: {
        isDeleted: false,
        OR: [
          {
            email: {
              equals: identifier,
              mode: "insensitive",
            },
          },
          {
            username: {
              equals: identifier,
              mode: "insensitive",
            },
          },
          {
            phone: identifier,
          },
        ],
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

    // 5. Validate user
    if (!user) {
      return NextResponse.json(
        {
          message: "Invalid username, phone number, email or password.",
        },
        { status: 401 }
      );
    }

    // 6. Check account status
    if (user.status !== "ACTIVE") {
      return NextResponse.json(
        {
          message:
            "Your account is disabled. Please contact the administrator.",
        },
        { status: 403 }
      );
    }

    // 7. Verify password
    const isPasswordValid = await compare(
      body.password,
      user.passwordHash
    );

    if (!isPasswordValid) {
      return NextResponse.json(
        {
          message: "Invalid username, phone number, email or password.",
        },
        { status: 401 }
      );
    }

    // 8. Extract assigned roles
    const roles = user.roles.map((role) => role.name);

    // 9. Extract directly assigned privileges
    const directPrivileges = user.privileges.map(
      (privilege) => privilege.name
    );

    // 10. Extract role-based privileges
    const rolePrivileges = user.roles.flatMap((role) =>
      role.privileges.map((privilege) => privilege.name)
    );

    // 11. Calculate effective privileges
    // Combine direct and role-based privileges without duplicates
    const privileges = [
      ...new Set([
        ...directPrivileges,
        ...rolePrivileges,
      ]),
    ];

    // 12. Update last login
    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        lastLogin: new Date(),
      },
    });

    // 13. Validate JWT secret
    const secretText = process.env.JOSE_SECRET;

    if (!secretText || secretText.length < 32) {
      throw new Error(
        "JOSE_SECRET must contain at least 32 characters."
      );
    }

    const secret = new TextEncoder().encode(secretText);

    // 14. Generate JWT
    const token = await new jose.SignJWT({
      id: user.id,
      email: user.email,
      name: user.name,
      username: user.username,
      roles,
      privileges,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("7d")
      .sign(secret);

    // 15. Create response
    const response = NextResponse.json(
      {
        message: "Login successful.",
        // API clients such as Postman can send this as an Authorization
        // Bearer token when they do not retain the HttpOnly cookie.
        accessToken: token,

        user: {
          id: user.id,
          name: user.name,
          username: user.username,
          email: user.email,
          phone: user.phone,
          profileImage: user.profileImage,
          status: user.status,

          // Assigned role names
          roles,

          // Direct privileges
          directPrivileges,

          // All effective privileges
          privileges,

          // Detailed role information
          roleDetails: user.roles.map((role) => ({
            id: role.id,
            name: role.name,
            description: role.description,
            privileges: role.privileges.map(
              (privilege) => privilege.name
            ),
          })),

          lastLogin: new Date(),
        },
      },
      { status: 200 }
    );

    // 16. Prevent caching of authentication response
    response.headers.set("Cache-Control", "no-store");

    // 17. Set authentication cookie
    const forwardedProtocol = request.headers
      .get("x-forwarded-proto")
      ?.split(",", 1)[0]
      ?.trim()
      .toLowerCase();
    const isHttps = forwardedProtocol
      ? forwardedProtocol === "https"
      : request.nextUrl.protocol === "https:";

    response.cookies.set({
      name: "login-token",
      value: token,
      httpOnly: true,
      // Secure cookies are rejected over plain HTTP (common in local Postman
      // testing), even when the app is running with NODE_ENV=production.
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;

  } catch (error) {
    console.error("Login API Error:", error);

    return NextResponse.json(
      {
        message: "An unexpected error occurred during login.",
      },
      { status: 500 }
    );
  }
}
