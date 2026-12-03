import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FlowTasks — Kanban Board",
  description: "Plan your work and keep every task moving.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
