import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { ALL_GUNS, GUNS_PER_CHALLENGE, gunById } from "@/lib/guns";
import { findUserById, makeChallengeRecord, updateUser, toPublicUser } from "@/lib/store";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const body = (await request.json()) as { gunIds?: string[] };
  const gunIds = Array.isArray(body.gunIds) ? body.gunIds : [];

  if (gunIds.length !== GUNS_PER_CHALLENGE || new Set(gunIds).size !== GUNS_PER_CHALLENGE) {
    return NextResponse.json(
      { error: `每局需确认 ${GUNS_PER_CHALLENGE} 把不同枪械` },
      { status: 400 }
    );
  }

  const validIds = new Set(ALL_GUNS.map((g) => g.id));
  if (!gunIds.every((id) => validIds.has(id))) {
    return NextResponse.json({ error: "包含无效枪械" }, { status: 400 });
  }

  const user = await findUserById(session.userId);
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 404 });
  }

  if (!gunIds.every((id) => user.remaining.includes(id))) {
    return NextResponse.json({ error: "所选枪械已不在转盘中" }, { status: 400 });
  }

  const guns = gunIds.map((id) => {
    const gun = gunById(id)!;
    return { id: gun.id, name: gun.name, category: gun.category };
  });

  const record = makeChallengeRecord(guns);
  const updated = await updateUser(session.userId, (u) => ({
    ...u,
    remaining: u.remaining.filter((id) => !gunIds.includes(id)),
    history: [record, ...u.history],
  }));

  return NextResponse.json({ user: toPublicUser(updated!), record });
}
