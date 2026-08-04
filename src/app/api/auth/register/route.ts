import { NextResponse } from "next/server";
import {
  createSessionToken,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { createUser, findUserByUsername, toPublicUser } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
    };
    const username = body.username?.trim() || "";
    const password = body.password || "";

    if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]{2,16}$/.test(username)) {
      return NextResponse.json(
        { error: "用户名需 2–16 位字母/数字/中文/下划线" },
        { status: 400 }
      );
    }
    if (password.length < 4 || password.length > 64) {
      return NextResponse.json(
        { error: "密码需 4–64 位" },
        { status: 400 }
      );
    }

    if (await findUserByUsername(username)) {
      return NextResponse.json({ error: "用户名已被占用" }, { status: 409 });
    }

    const { hash, salt } = hashPassword(password);
    const user = await createUser(username, hash, salt);
    const token = createSessionToken(user.id, user.username);
    await setSessionCookie(token);

    return NextResponse.json({ user: toPublicUser(user) });
  } catch (err) {
    console.error("[register]", err);
    const message = err instanceof Error ? err.message : "注册失败";
    if (message === "USERNAME_TAKEN") {
      return NextResponse.json({ error: "用户名已被占用" }, { status: 409 });
    }
    // 配置类错误直接返回文案，方便在浏览器 Network 里看到原因
    const expose =
      /DATABASE_URL|Vercel|json|Neon|connect|ECONN|timeout/i.test(message);
    return NextResponse.json(
      {
        error: expose
          ? message
          : process.env.NODE_ENV === "development"
            ? `注册失败: ${message}`
            : "注册失败",
      },
      { status: 500 }
    );
  }
}
