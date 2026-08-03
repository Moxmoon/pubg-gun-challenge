import { NextResponse } from "next/server";
import {
  createSessionToken,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { findUserByUsername, toPublicUser } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
    };
    const username = body.username?.trim() || "";
    const password = body.password || "";

    const user = await findUserByUsername(username);
    if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      return NextResponse.json({ error: "账号或密码错误" }, { status: 401 });
    }

    const token = createSessionToken(user.id, user.username);
    await setSessionCookie(token);
    return NextResponse.json({ user: toPublicUser(user) });
  } catch {
    return NextResponse.json({ error: "登录失败" }, { status: 500 });
  }
}
