import { NextResponse } from "next/server";
import { databaseError, isPriority, isTaskStatus, isUuid, jsonError, parseDueDate } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return jsonError("A valid JSON body is required.", 400); }
  const input = body as { boardId?: unknown; tasks?: unknown } | null;
  const boardId = input?.boardId;
  if (!isUuid(boardId)) return jsonError("A valid boardId is required.", 400);
  if (!Array.isArray(input?.tasks) || input.tasks.length > 500) return jsonError("Tasks must be an array of up to 500 items.", 400);
  const items = input.tasks.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const task = item as Record<string, unknown>;
    const dueDate = parseDueDate(task.dueDate);
    if (!isUuid(task.id) || typeof task.title !== "string" || !task.title.trim() || task.title.length > 120 || typeof task.description !== "string" || task.description.length > 500 || !isTaskStatus(task.status) || !isPriority(task.priority) || dueDate === undefined) return null;
    return { id: task.id, title: task.title.trim(), description: task.description.trim() || null, status: task.status, priority: task.priority, dueDate, boardId, position: 0 };
  });
  if (items.some((item) => item === null)) return jsonError("One or more imported tasks are invalid.", 400);
  try {
    const result = await prisma.$transaction(async (tx) => {
      if (!await tx.board.findUnique({ where: { id: boardId }, select: { id: true } })) return { kind: "missing" as const };
      if (await tx.task.count({ where: { boardId } })) return { kind: "exists" as const };
      const ordered = items as NonNullable<(typeof items)[number]>[];
      const positions = new Map<string, number>();
      await tx.task.createMany({ data: ordered.map((task) => { const position = positions.get(task.status) ?? 0; positions.set(task.status, position + 1); return { ...task, position }; }) });
      return { kind: "imported" as const, count: ordered.length };
    });
    if (result.kind === "missing") return jsonError("Board not found.", 404);
    if (result.kind === "exists") return jsonError("This board already has tasks; legacy data was not imported.", 409);
    return NextResponse.json({ imported: result.count }, { status: 201 });
  } catch (error) { return databaseError(error); }
}
