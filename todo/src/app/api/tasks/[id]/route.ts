import { NextResponse } from "next/server";
import { databaseError, isPriority, isTaskStatus, isUuid, jsonError, parseDueDate } from "@/lib/api";
import { prisma } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const { id } = await context.params;
  if (!isUuid(id)) return jsonError("Task ID must be a UUID.", 400);
  let body: unknown;
  try { body = await request.json(); } catch { return jsonError("A valid JSON body is required.", 400); }
  const input = body as Record<string, unknown> | null;
  if (!input || typeof input !== "object" || Array.isArray(input)) return jsonError("A JSON object is required.", 400);
  const data: { title?: string; description?: string | null; status?: "TODO" | "IN_PROGRESS" | "DONE"; priority?: "LOW" | "MEDIUM" | "HIGH"; dueDate?: Date | null; position?: number } = {};
  if ("title" in (input ?? {})) { if (typeof input!.title !== "string" || !input!.title.trim() || input!.title.trim().length > 120) return jsonError("Task title must contain 1 to 120 characters.", 400); data.title = (input!.title as string).trim(); }
  if ("description" in (input ?? {})) { if (typeof input!.description !== "string" || input!.description.length > 500) return jsonError("Description must be 500 characters or fewer.", 400); data.description = (input!.description as string).trim() || null; }
  if ("status" in (input ?? {})) { if (!isTaskStatus(input!.status)) return jsonError("Task status is invalid.", 400); data.status = input!.status; }
  if ("priority" in (input ?? {})) { if (!isPriority(input!.priority)) return jsonError("Task priority is invalid.", 400); data.priority = input!.priority; }
  if ("dueDate" in (input ?? {})) { const date = parseDueDate(input!.dueDate); if (date === undefined) return jsonError("Due date must be a valid YYYY-MM-DD date.", 400); data.dueDate = date; }
  if ("position" in (input ?? {})) { if (typeof input!.position !== "number" || !Number.isFinite(input!.position) || input!.position < 0) return jsonError("Position must be a non-negative number.", 400); data.position = input!.position; }
  if (!Object.keys(data).length) return jsonError("At least one valid task field is required.", 400);
  try { const task = await prisma.task.update({ where: { id }, data }); return NextResponse.json({ task }); }
  catch (error) { return databaseError(error); }
}

export async function DELETE(_request: Request, context: Context) {
  const { id } = await context.params;
  if (!isUuid(id)) return jsonError("Task ID must be a UUID.", 400);
  try { await prisma.task.delete({ where: { id } }); return new NextResponse(null, { status: 204 }); }
  catch (error) { return databaseError(error); }
}
