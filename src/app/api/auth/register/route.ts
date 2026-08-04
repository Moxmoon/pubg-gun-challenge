import { NextResponse } from "next/server";

/** 注册暂未开放：仅数据库已有账号可登录 */
export async function POST() {
  return NextResponse.json(
    { error: "注册暂未开放，请使用已有账号登录" },
    { status: 403 }
  );
}
