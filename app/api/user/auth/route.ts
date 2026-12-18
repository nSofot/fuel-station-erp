
import prisma from "@/lib/prisma";
import { compare } from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { SignJWT } from "jose";

// POST /api/user/auth

export async function POST(request: NextRequest) {
  try {
    // 1. Read request body
    const body = await request.json();

    const { identifier, password } = body;

    // 2. Validate identifier
    if (
      !identifier ||
      typeof identifier !== "string" ||
      !identifier.trim()
    ) {
      return NextResponse.json(
        { message: "Email, username, or phone number is required." },
        { status: 422 }
      );
    }

    // 3. Validate password
    if (
      !password ||
      typeof password !== "string" ||
      password.length > 128
    ) {
      return NextResponse.json(
        { message: "A valid password is required." },
        { status: 422 }
      );
    }

    // 4. Normalize identifier
    const loginIdentifier = identifier.trim();

    const normalizedEmail = loginIdentifier.toLowerCase();

    const normalizedUsername = loginIdentifier.trim();

    // Normalize phone number by removing spaces and common separators.
    const normalizedPhone = loginIdentifier.replace(/[\s()-]/g, "");

    // 5. Find user using email, username, or phone
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          {
            email: normalizedEmail,
          },
          {
            username: normalizedUsername,
          },
          {
            phone: normalizedPhone,
          },
        ],
      },
      include: {
        roles: true,
        privileges: true,
      },
    });

    // 6. Verify user credentials
    if (!user) {
      return NextResponse.json(
        { message: "Invalid login credentials." },
        { status: 401 }
      );
    }

    // 7. Verify password
    const isPasswordValid = await compare(
      password,
      user.passwordHash
    );

    if (!isPasswordValid) {
      return NextResponse.json(
        { message: "Invalid user password." },
        { status: 401 }
      );
    }

    // 8. Check account status
    if (user.status !== "ACTIVE") {
      return NextResponse.json(
        {
          message:
            "Your account is disabled. Please contact the administrator.",
        },
        { status: 403 }
      );
    }

    // 9. Validate JWT secret
    const secretText = process.env.JOSE_SECRET;

    if (
      !secretText ||
      new TextEncoder().encode(secretText).length < 32
    ) {
      throw new Error(
        "JOSE_SECRET must contain at least 32 bytes."
      );
    }

    const secret = new TextEncoder().encode(secretText);

    // 10. Extract roles and privileges
    const roles = user.roles.map((role) => role.name);

    const privileges = user.privileges.map(
      (privilege) => privilege.name
    );

    // 11. Generate JWT
    const token = await new SignJWT({
      id: user.id,
      email: user.email,
      username: user.username,
      name: user.name,
      roles,
      privileges,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("7d")
      .sign(secret);

    // 12. Update last login
    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        lastLogin: new Date(),
      },
    });

    // 13. Create response
    const response = NextResponse.json(
      {
        message: "Login successful.",
        user: {
          id: user.id,
          name: user.name,
          username: user.username,
          email: user.email,
          phone: user.phone,
          roles,
          privileges,
        },
      },
      { status: 200 }
    );

    // 14. Set authentication cookie
    response.cookies.set({
      name: "login-token",
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;

  } catch (error) {
    console.error("Login error:", error);

    return NextResponse.json(
      {
        message: "An error occurred during login.",
      },
      { status: 500 }
    );
  }
}
