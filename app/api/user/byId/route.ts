
import prisma from "@/lib/prisma";
import { getUser, isPrivileged } from "@/utils/authentication";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {

    try {

        // 1. Check authentication
        const requestedUser = await getUser(request);

        if (requestedUser == null) {
            return NextResponse.json(
                { message: "You are not logged in" },
                { status: 401 }
            );
        }

        // 2. Get ID from query parameters
        const id = request.nextUrl.searchParams.get("id");

        if (!id) {
            return NextResponse.json(
                { message: "User ID is required" },
                { status: 400 }
            );
        }

        // 3. Check whether requesting own profile
        const isOwnProfile = requestedUser.id === id;

        // 4. Check privilege if requesting another user
        if (!isOwnProfile) {

            const havePrivilege = await isPrivileged(
                request,
                "users:read"
            );

            if (!havePrivilege) {
                return NextResponse.json(
                    {
                        message: "You do not have the privilege to view this user"
                    },
                    { status: 403 }
                );
            }
        }

        // 5. Find user
        const user = await prisma.user.findUnique({
            where: {
                id: id
            },
            select: {
                id: true,
                email: true,
                phone: true,
                name: true,
                username: true,
                profileImage: true,
                roles: true,
                status: true,
                createdAt: true,
                updatedAt: true,
                lastLogin: true,
                privileges: true
            }
        });

        // 6. Check user existence
        if (user == null) {
            return NextResponse.json(
                { message: "User not found" },
                { status: 404 }
            );
        }

        // 7. Return response
        return NextResponse.json(
            {
                message: "User fetched successfully",
                data: user
            },
            { status: 200 }
        );

    } catch (error) {

        console.error("GET User By ID Error:", error);

        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );
    }
}
