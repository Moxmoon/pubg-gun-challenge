import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { allGunIds } from "@/lib/guns";
import { toPublicUser, updateUser } from "@/lib/store";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const updated = await updateUser(session.userId, (u) => ({
    ...u,
    remaining: allGunIds(),
    history: [],
  }));

  if (!updated) {
    return NextResponse.json({ error: "用户不存在" }, { status: 404 });
  }

  return NextResponse.json({ user: toPublicUser(updated) });
}
