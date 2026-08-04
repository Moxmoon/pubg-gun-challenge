import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { findUserById, toPublicUser, updateUser } from "@/lib/store";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const body = (await request.json()) as { id?: string };

  if (!body.id || typeof body.id !== "string") {
    return NextResponse.json({ error: "缺少记录 id" }, { status: 400 });
  }

  const user = await findUserById(session.userId);
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 404 });
  }

  if (!user.history.some((h) => h.id === body.id)) {
    return NextResponse.json({ error: "记录不存在" }, { status: 404 });
  }

  const updated = await updateUser(session.userId, (u) => ({
    ...u,
    history: u.history.filter((h) => h.id !== body.id),
  }));

  return NextResponse.json({ user: toPublicUser(updated!) });
}
