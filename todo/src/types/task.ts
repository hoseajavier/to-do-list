export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type Priority = "LOW" | "MEDIUM" | "HIGH";

export type Task = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
};

export const COLUMNS: { id: TaskStatus; title: string; hint: string }[] = [
  { id: "TODO", title: "To Do", hint: "Ready when you are" },
  { id: "IN_PROGRESS", title: "In Progress", hint: "Work in motion" },
  { id: "DONE", title: "Done", hint: "Nicely accomplished" },
];
