import { NextResponse } from "next/server";
import { isUuid, jsonError, databaseError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const board = await prisma.board.findFirst({ orderBy: { createdAt: "asc" } })
      ?? await prisma.board.create({ data: { name: "My workspace" } });
    return NextResponse.json({ boards: [board], board });
  } catch (error) { return databaseError(error); }
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return jsonError("A valid JSON body is required.", 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return jsonError("A JSON object is required.", 400);
  const name = (body as { name?: unknown } | null)?.name;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 80) return jsonError("Board name must contain 1 to 80 characters.", 400);
  const id = (body as { id?: unknown }).id;
  if (id !== undefined && !isUuid(id)) return jsonError("Board ID must be a UUID.", 400);
  try { return NextResponse.json(await prisma.board.create({ data: { ...(id ? { id } : {}), name: name.trim() } }), { status: 201 }); }
  catch (error) { return databaseError(error); }
}
