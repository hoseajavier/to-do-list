import { NextResponse } from "next/server";
import { databaseError, isPriority, isTaskStatus, isUuid, jsonError, parseDueDate } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const boardId = new URL(request.url).searchParams.get("boardId");
  if (!isUuid(boardId)) return jsonError("A valid boardId is required.", 400);
  try {
    if (!await prisma.board.findUnique({ where: { id: boardId }, select: { id: true } })) return jsonError("Board not found.", 404);
    const tasks = await prisma.task.findMany({ where: { boardId }, orderBy: [{ status: "asc" }, { position: "asc" }, { createdAt: "asc" }] });
    return NextResponse.json({ tasks });
  } catch (error) { return databaseError(error); }
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return jsonError("A valid JSON body is required.", 400); }
  const input = body as Record<string, unknown> | null;
  const title = input?.title;
  const boardId = input?.boardId;
  const status = input?.status ?? "TODO";
  const priority = input?.priority ?? "MEDIUM";
  const description = input?.description ?? "";
  const dueDate = parseDueDate(input?.dueDate);
  if (typeof title !== "string" || !title.trim() || title.trim().length > 120) return jsonError("Task title must contain 1 to 120 characters.", 400);
  if (typeof description !== "string" || description.length > 500) return jsonError("Description must be 500 characters or fewer.", 400);
  if (!isUuid(boardId)) return jsonError("A valid boardId is required.", 400);
  if (!isTaskStatus(status) || !isPriority(priority)) return jsonError("Task status or priority is invalid.", 400);
  if (dueDate === undefined) return jsonError("Due date must be a valid YYYY-MM-DD date.", 400);
  const id = input?.id;
  if (id !== undefined && !isUuid(id)) return jsonError("Task ID must be a UUID.", 400);
  try {
    const board = await prisma.board.findUnique({ where: { id: boardId }, select: { id: true } });
    if (!board) return jsonError("Board not found.", 404);
    const position = await prisma.task.count({ where: { boardId, status } });
    const task = await prisma.task.create({ data: { ...(id ? { id } : {}), title: title.trim(), description: description.trim() || null, status, priority, dueDate, position, boardId } });
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) { return databaseError(error); }
}
