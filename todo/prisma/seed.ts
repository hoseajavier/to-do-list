import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

if (process.env.NODE_ENV === "production") throw new Error("Demo seed data can only be created outside production.");

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL ?? "" });
const prisma = new PrismaClient({ adapter });

async function main() {
  let board = await prisma.board.findFirst({ orderBy: { createdAt: "asc" } });
  if (!board) board = await prisma.board.create({ data: { name: "My workspace" } });
  if (await prisma.task.count({ where: { boardId: board.id } })) {
    console.log("Demo seed skipped: this board already contains tasks.");
    return;
  }

  await prisma.task.createMany({ data: [
    { title: "[Demo] Shape the project plan", description: "Outline the next milestones and owners.", status: "TODO", priority: "HIGH", boardId: board.id, position: 0 },
    { title: "[Demo] Review the first draft", description: "Gather feedback from the team.", status: "IN_PROGRESS", priority: "MEDIUM", boardId: board.id, position: 0 },
    { title: "[Demo] Set up your FlowTasks board", description: "Your tasks stay saved in PostgreSQL.", status: "DONE", priority: "LOW", boardId: board.id, position: 0 },
  ] });
  console.log("Demo tasks added. Run this seed again only after clearing the board yourself.");
}

main().catch((error: unknown) => { console.error("Could not seed demo tasks.", error); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
