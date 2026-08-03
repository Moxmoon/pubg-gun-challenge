import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { toPublicUser, updateUser } from "@/lib/store";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const body = (await request.json()) as {
    id?: string;
    success?: boolean | null;
  };

  if (!body.id || typeof body.id !== "string") {
    return NextResponse.json({ error: "缺少记录 id" }, { status: 400 });
  }

  if (!(body.success === true || body.success === false || body.success === null)) {
    return NextResponse.json({ error: "success 参数无效" }, { status: 400 });
  }

  const updated = await updateUser(session.userId, (u) => {
    const found = u.history.some((h) => h.id === body.id);
    if (!found) return u;
    return {
      ...u,
      history: u.history.map((h) =>
        h.id === body.id ? { ...h, success: body.success! } : h
      ),
    };
  });

  if (!updated) {
    return NextResponse.json({ error: "用户不存在" }, { status: 404 });
  }

  if (!updated.history.some((h) => h.id === body.id)) {
    return NextResponse.json({ error: "记录不存在" }, { status: 404 });
  }

  return NextResponse.json({ user: toPublicUser(updated) });
}
