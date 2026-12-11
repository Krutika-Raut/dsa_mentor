import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { z } from "zod";
import { incrementRateLimit } from "@/lib/rateLimit";
import bcrypt from "bcryptjs";

export async function POST(request: NextRequest) {
  try {
    const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rate = await incrementRateLimit({ key: `register:${address}`, limit: 15, windowMs: 60_000 });
    if (!rate.allowed) return NextResponse.json({ error: "Try again in a minute." }, { status: 429 });

    const parsed = z.object({
      email: z.string().trim().email().max(254),
      username: z.string().trim().regex(/^[a-zA-Z0-9_]{3,32}$/),
      password: z.string().min(8).refine((password) => Buffer.byteLength(password) <= 72),
      name: z.string().trim().max(100).optional(),
    }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid email, a 3–32 character username (letters, numbers, or underscores), and a password of at least 8 characters and at most 72 bytes." }, { status: 400 });
    }
    const { username, password, name } = parsed.data;
    const email = parsed.data.email.toLowerCase();

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }],
      },
    });

    if (existingUser) {
      if (existingUser.email === email) {
        return NextResponse.json(
          { error: "Email already registered" },
          { status: 400 },
        );
      }
      if (existingUser.username === username) {
        return NextResponse.json(
          { error: "Username already taken" },
          { status: 400 },
        );
      }
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        username,
        password: hashedPassword,
        name: name || username,
        image: null,
        bio: null,
        location: null,
        websiteUrl: null,
        linkedinUrl: null,
        githubUrl: null,
        languages: [],
        skills: [],
        quote: [],
      },
      select: {
        id: true,
        email: true,
        username: true,
        name: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        message: "User created successfully",
        user,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "That email or username is already registered." }, { status: 409 });
    }
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Failed to create user" },
      { status: 500 },
    );
  }
}
