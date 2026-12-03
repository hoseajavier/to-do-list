import { Prisma } from "@/generated/prisma/client";
import { NextResponse } from "next/server";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function isTaskStatus(value: unknown): value is "TODO" | "IN_PROGRESS" | "DONE" {
  return value === "TODO" || value === "IN_PROGRESS" || value === "DONE";
}

export function isPriority(value: unknown): value is "LOW" | "MEDIUM" | "HIGH" {
  return value === "LOW" || value === "MEDIUM" || value === "HIGH";
}

export function parseDueDate(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? undefined : date;
}

export function databaseError(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return jsonError("The requested record was not found.", 404);
  console.error("Database request failed.");
  return jsonError("The database request could not be completed. Check the local database configuration.", 503);
}
