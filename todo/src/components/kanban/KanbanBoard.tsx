"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCenter, pointerWithin, useDroppable, useSensor, useSensors, type CollisionDetection, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AlertTriangle, ArrowDownUp, BellRing, CalendarDays, Check, CircleCheck, Clock3, Flag, LayoutGrid, ListTodo, MoreHorizontal, Pencil, Plus, Search, Sparkles, Trash2, X } from "lucide-react";
import { COLUMNS, type Priority, type Task, type TaskStatus } from "@/types/task";

const priorityLabel: Record<Priority, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High" };

type Board = { id: string; name: string };
type ApiTask = Omit<Task, "dueDate"> & { dueDate: string | null };

async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...options, headers: { "Content-Type": "application/json", ...options?.headers } });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed (${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function mapApiTask(task: ApiTask): Task {
  return { ...task, dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "" };
}

function readLegacyTasks(): Omit<Task, "id">[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem("tasks") ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.map((item) => {
      const old = item as Record<string, unknown>;
      return {
        title: String(old.title ?? old.text ?? "Untitled task"),
        description: String(old.description ?? ""),
        status: old.status === "IN_PROGRESS" || old.status === "TODO" || old.status === "DONE" ? old.status : old.completed ? "DONE" : "TODO",
        priority: old.priority === "LOW" || old.priority === "HIGH" ? old.priority : "MEDIUM",
        dueDate: typeof old.dueDate === "string" ? old.dueDate.slice(0, 10) : "",
      } as Omit<Task, "id">;
    }).filter((task) => task.title.trim().length > 0 && task.title.length <= 120);
  } catch { return []; }
}

function TaskCard({ task, onEdit, onDelete }: { task: Task; onEdit: (task: Task) => void; onDelete: (task: Task) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  const [menuOpen, setMenuOpen] = useState(false);
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 };
  return <article ref={setNodeRef} style={style} className={`task-card ${isDragging ? "task-card-dragging" : ""}`} {...attributes} {...listeners}>
    <div className="card-topline"><span className={`priority priority-${task.priority.toLowerCase()}`}><Flag size={12} />{priorityLabel[task.priority]}</span>
      <button className="icon-button card-menu-trigger" aria-label={`Actions for ${task.title}`} onClick={() => setMenuOpen(!menuOpen)}><MoreHorizontal size={18} /></button>
      {menuOpen && <div className="card-menu"><button onClick={() => { onEdit(task); setMenuOpen(false); }}><Pencil size={14} /> Edit task</button><button className="danger-action" onClick={() => { onDelete(task); setMenuOpen(false); }}><Trash2 size={14} /> Delete task</button></div>}
    </div>
    <div className={`task-title ${task.status === "DONE" ? "completed-title" : ""}`}>{task.status === "DONE" && <CircleCheck size={17} className="done-check" aria-label="Done" />}<span>{task.title}</span></div>
    {task.description && <p className="task-description">{task.description}</p>}
    <div className="card-footer"><span className="drag-handle" aria-hidden="true"><ArrowDownUp size={14} /> Drag to move</span>{task.dueDate && <span className="due-date"><CalendarDays size={13} />{new Date(`${task.dueDate}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>}</div>
  </article>;
}

function TaskColumn({ status, tasks, onAdd, onEdit, onDelete }: { status: TaskStatus; tasks: Task[]; onAdd: (status: TaskStatus) => void; onEdit: (task: Task) => void; onDelete: (task: Task) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const taskIds = useMemo(() => tasks.map((task) => task.id), [tasks]);
  const column = COLUMNS.find((item) => item.id === status)!;
  const icon = status === "TODO" ? <ListTodo size={17} /> : status === "IN_PROGRESS" ? <Clock3 size={17} /> : <CircleCheck size={17} />;
  return <section ref={setNodeRef} className={`board-column column-${status.toLowerCase()} ${isOver ? "column-over" : ""}`}>
    <div className="column-heading"><div className="column-title-row"><span className={`column-icon icon-${status.toLowerCase()}`}>{icon}</span><div><h2>{column.title}</h2><p>{column.hint}</p></div><span className="task-count">{tasks.length}</span></div></div>
    <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
      <div className="task-list">{tasks.length ? tasks.map((task) => <TaskCard key={task.id} task={task} onEdit={onEdit} onDelete={onDelete} />) : <div className={`empty-state ${isOver ? "empty-state-over" : ""}`}><span className="empty-icon">{isOver ? <ArrowDownUp size={18} /> : status === "TODO" ? <Sparkles size={18} /> : status === "DONE" ? <Check size={18} /> : <Clock3 size={18} />}</span><p>{isOver ? "Drop task here" : status === "TODO" ? "A fresh start" : status === "DONE" ? "Nothing here yet" : "Room to make progress"}</p><span>{isOver ? `Move to ${column.title}` : status === "TODO" ? "Add a task to get things rolling." : status === "DONE" ? "Finished tasks will land here." : "Drag a task here when you start."}</span></div>}</div>
    </SortableContext><button className="add-column-task" onClick={() => onAdd(status)}><Plus size={16} /> Add a task</button>
  </section>;
}

function DeleteTaskDialog({ task, onCancel, onConfirm, busy }: { task: Task; onCancel: () => void; onConfirm: () => void; busy: boolean }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
    <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-dialog-title" aria-describedby="delete-dialog-description">
      <div className="confirm-icon"><AlertTriangle size={21} /></div>
      <div className="confirm-copy"><span className="dialog-kicker">DELETE TASK</span><h2 id="delete-dialog-title">Delete this task?</h2><p id="delete-dialog-description">“{task.title}” will be permanently removed. This action can’t be undone.</p></div>
      <div className="dialog-actions"><button type="button" className="cancel-button" onClick={onCancel} disabled={busy}>Keep task</button><button type="button" className="delete-confirm-button" onClick={onConfirm} disabled={busy}>{busy ? "Deleting…" : <><Trash2 size={15} /> Delete task</>}</button></div>
    </section>
  </div>;
}

function TaskDialog({ task, initialStatus, onClose, onSave }: { task: Task | null; initialStatus: TaskStatus; onClose: () => void; onSave: (task: Omit<Task, "id">) => void }) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? initialStatus);
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "MEDIUM");
  const [dueDate, setDueDate] = useState(task?.dueDate ?? "");
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!title.trim()) return; onSave({ title: title.trim(), description: description.trim(), status, priority, dueDate }); }
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><form className="task-dialog" onSubmit={submit}>
    <div className="dialog-heading"><div><span className="dialog-kicker">TASK DETAILS</span><h2>{task ? "Edit task" : "Create a task"}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>
    <label className="field-label">Task name<input autoFocus maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Prepare project proposal" required /></label>
    <label className="field-label">Description <span className="optional-label">Optional</span><textarea rows={3} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add a few details to help you get started…" /></label>
    <div className="field-row"><label className="field-label">Status<select value={status} onChange={(event) => setStatus(event.target.value as TaskStatus)}>{COLUMNS.map((column) => <option key={column.id} value={column.id}>{column.title}</option>)}</select></label><label className="field-label">Priority<select value={priority} onChange={(event) => setPriority(event.target.value as Priority)}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></label></div>
    <label className="field-label">Due date <span className="optional-label">Optional</span><input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
    <div className="dialog-actions"><button type="button" className="cancel-button" onClick={onClose}>Cancel</button><button type="submit" className="save-button">{task ? "Save changes" : <><Plus size={16} /> Create task</>}</button></div>
  </form></div>;
}

export default function KanbanBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ready, setReady] = useState(false);
  const [board, setBoard] = useState<Board | null>(null);
  const [connectionError, setConnectionError] = useState("");
  const [dialog, setDialog] = useState<{ task: Task | null; status: TaskStatus } | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [query, setQuery] = useState("");
  const [today, setToday] = useState(() => new Date());
  const [dismissedDeadlines, setDismissedDeadlines] = useState<string[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  useEffect(() => {
    let cancelled = false;
    async function loadBoard() {
      try {
        const result = await api<{ board: Board }>("/api/boards");
        if (cancelled) return;
        setBoard(result.board);
        const current = await api<{ tasks: ApiTask[] }>(`/api/tasks?boardId=${result.board.id}`);
        if (cancelled) return;
        let loaded = current.tasks.map(mapApiTask);
        const importedKey = `flowtasks:legacy-imported:${result.board.id}`;
        if (!loaded.length && localStorage.getItem(importedKey) !== "true") {
          const legacy = readLegacyTasks();
          if (legacy.length) {
            const payload = legacy.map((task) => ({ ...task, id: crypto.randomUUID() }));
            try {
              await api("/api/tasks/import", { method: "POST", body: JSON.stringify({ boardId: result.board.id, tasks: payload }) });
              const refreshed = await api<{ tasks: ApiTask[] }>(`/api/tasks?boardId=${result.board.id}`);
              loaded = refreshed.tasks.map(mapApiTask);
            } catch (error) {
              if (!(error instanceof Error) || !error.message.includes("already has tasks")) throw error;
              const refreshed = await api<{ tasks: ApiTask[] }>(`/api/tasks?boardId=${result.board.id}`);
              loaded = refreshed.tasks.map(mapApiTask);
            }
          }
          localStorage.setItem(importedKey, "true");
        } else if (loaded.length) localStorage.setItem(importedKey, "true");
        setTasks(loaded);
        setConnectionError("");
      } catch (error) {
        if (!cancelled) setConnectionError(error instanceof Error ? error.message : "Could not connect to the local database.");
      } finally { if (!cancelled) setReady(true); }
    }
    void loadBoard();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(new Date()), 60 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const visibleTasks = useMemo(() => tasks.filter((task) => `${task.title} ${task.description}`.toLowerCase().includes(query.toLowerCase())), [tasks, query]);
  const deadlineNotifications = useMemo(() => tasks.flatMap((task) => {
    if (!task.dueDate || task.status === "DONE" || dismissedDeadlines.includes(task.id)) return [];
    const [year, month, day] = task.dueDate.split("-").map(Number);
    const due = new Date(year, month - 1, day);
    const current = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const daysUntil = Math.round((due.getTime() - current.getTime()) / 86_400_000);
    return daysUntil <= 3 ? [{ task, daysUntil }] : [];
  }).sort((a, b) => a.daysUntil - b.daysUntil), [tasks, today, dismissedDeadlines]);
  const completed = tasks.filter((task) => task.status === "DONE").length;
  const progress = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
  async function saveTask(values: Omit<Task, "id">) {
    if (!board) { setConnectionError("The board is unavailable. Connect PostgreSQL and apply the Prisma migration first."); return; }
    try {
      if (dialog?.task) {
        const result = await api<{ task: ApiTask }>(`/api/tasks/${dialog.task.id}`, { method: "PATCH", body: JSON.stringify(values) });
        setTasks((current) => current.map((task) => task.id === dialog.task!.id ? mapApiTask(result.task) : task));
      } else {
        const result = await api<{ task: ApiTask }>("/api/tasks", { method: "POST", body: JSON.stringify({ ...values, boardId: board.id }) });
        setTasks((current) => [...current, mapApiTask(result.task)]);
      }
      setDialog(null); setConnectionError("");
    } catch (error) { setConnectionError(error instanceof Error ? error.message : "Could not save this task."); }
  }
  async function deleteTask() {
    if (!deleteCandidate || deleting) return;
    setDeleting(true);
    try { await api(`/api/tasks/${deleteCandidate.id}`, { method: "DELETE" }); setTasks((current) => current.filter((item) => item.id !== deleteCandidate.id)); setDeleteCandidate(null); setConnectionError(""); }
    catch (error) { setConnectionError(error instanceof Error ? error.message : "Could not delete this task."); }
    finally { setDeleting(false); }
  }
  async function dragEnd(event: DragEndEvent) {
    setActiveTask(null);
    const { active, over } = event;
    if (!over) return;
    const from = tasks.find((task) => task.id === active.id);
    if (!from) return;
    const target = tasks.find((task) => task.id === over.id);
    const nextStatus = target?.status ?? (COLUMNS.some((column) => column.id === over.id) ? over.id as TaskStatus : from.status);
    try {
      let finalTasks = tasks;
      const source = tasks.filter((task) => task.status === from.status);
      const destination = tasks.filter((task) => task.status === nextStatus);
      if (from.status === nextStatus && target) {
        const moved = arrayMove(source, source.findIndex((task) => task.id === from.id), source.findIndex((task) => task.id === target.id));
        finalTasks = [...tasks.filter((task) => task.status !== from.status), ...moved];
      } else if (from.status !== nextStatus) {
        const movedSource = source.filter((task) => task.id !== from.id);
        const movedDestination = [...destination, { ...from, status: nextStatus }];
        finalTasks = [...tasks.filter((task) => task.status !== from.status && task.status !== nextStatus), ...movedSource, ...movedDestination];
      }
      const affected = finalTasks.filter((task) => task.status === from.status || task.status === nextStatus);
      const updates = await Promise.all(affected.map((task) => api<{ task: ApiTask }>(`/api/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({ status: task.status, position: finalTasks.filter((item) => item.status === task.status).findIndex((item) => item.id === task.id) }) })));
      const saved = new Map(updates.map(({ task }) => [task.id, mapApiTask(task)]));
      setTasks((current) => finalTasks.map((task) => saved.get(task.id) ?? task));
      setConnectionError("");
    } catch (error) { setConnectionError(error instanceof Error ? error.message : "Could not move this task."); }
  }
  const collisionDetection: CollisionDetection = (args) => {
    const pointerCollisions = pointerWithin(args);
    const cardCollisions = pointerCollisions.filter((collision) => !COLUMNS.some((column) => column.id === collision.id));
    return cardCollisions.length ? cardCollisions : pointerCollisions.length ? pointerCollisions : closestCenter(args);
  };
  return <main className="app-shell"><header className="topbar"><a className="brand" href="#" aria-label="FlowTasks home"><span className="brand-mark"><LayoutGrid size={19} /></span><span>flow<span>tasks</span></span></a><span className="topbar-divider" /><span className="workspace-name">My workspace</span><div className="topbar-spacer" /><div className="notification-menu"><button className={`notification-trigger ${notificationsOpen ? "notification-trigger-open" : ""}`} type="button" aria-label={`Notifications: ${deadlineNotifications.length} deadline reminders`} aria-expanded={notificationsOpen} aria-controls="deadline-notification-panel" onClick={() => setNotificationsOpen((open) => !open)}><BellRing size={18} />{deadlineNotifications.length > 0 && <span className="notification-badge">{deadlineNotifications.length > 9 ? "9+" : deadlineNotifications.length}</span>}</button>{notificationsOpen && <section className="notification-panel" id="deadline-notification-panel" aria-label="Deadline notifications"><div className="notification-panel-heading"><div><h2>Notifications</h2><p>{deadlineNotifications.length ? `${deadlineNotifications.length} deadline reminder${deadlineNotifications.length === 1 ? "" : "s"}` : "You’re all caught up"}</p></div><button className="icon-button" type="button" aria-label="Close notifications" onClick={() => setNotificationsOpen(false)}><X size={17} /></button></div>{deadlineNotifications.length ? <div className="notification-panel-list">{deadlineNotifications.map(({ task, daysUntil }) => <article className={`notification-item ${daysUntil < 0 ? "notice-overdue" : daysUntil === 0 ? "notice-today" : ""}`} key={task.id}><span className="notice-indicator" /><div className="notice-copy"><strong>{task.title}</strong><span>{daysUntil < 0 ? `Overdue by ${Math.abs(daysUntil)} day${daysUntil === -1 ? "" : "s"}` : daysUntil === 0 ? "Due today" : `Due in ${daysUntil} day${daysUntil === 1 ? "" : "s"}`} · {new Date(`${task.dueDate}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span></div><button className="notice-dismiss" type="button" aria-label={`Dismiss reminder for ${task.title}`} onClick={() => setDismissedDeadlines((current) => [...current, task.id])}><X size={14} /></button></article>)}</div> : <div className="notification-empty"><span><BellRing size={18} /></span><p>No upcoming deadlines</p><small>Tasks due within 3 days will show up here.</small></div>}</section>}</div><span className="avatar" aria-label="Your profile">FT</span></header>
    <div className="page-wrap"><section className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot" /> YOUR WORKSPACE <span className="eyebrow-slash">/</span> TASK BOARD</div><h1>Good things are <span>in progress.</span></h1><p className="page-subtitle">A little progress each day adds up to big results.</p></div><button className="primary-button" onClick={() => setDialog({ task: null, status: "TODO" })}><Plus size={17} strokeWidth={2.5} /> New task</button></section>
      {connectionError && <div className="connection-alert" role="status"><span>{ready ? "Database connection issue" : "Connecting to PostgreSQL"}</span><p>{connectionError}{connectionError.toLowerCase().includes("database configuration") && " Add DATABASE_URL to todo/.env.local and run the Prisma migration."}</p></div>}
      <section className="overview-card"><div className="overview-left"><span className="overview-icon"><LayoutGrid size={18} /></span><div><span className="overview-label">BOARD OVERVIEW</span><span className="overview-caption">{board?.name ?? "Your tasks, at a glance"}</span></div></div><div className="overview-divider" /><div className="overview-stat"><span className="stat-value">{tasks.length}</span><span className="stat-label">Total tasks</span></div><div className="overview-stat"><span className="stat-value">{completed}</span><span className="stat-label">Completed</span></div><div className="overview-stat progress-stat"><span className="stat-value">{progress}<small>%</small></span><span className="stat-label">Progress</span><span className="progress-track"><span style={{ width: `${progress}%` }} /></span></div><div className="overview-spacer" /><span className="updated-label"><span /> {ready && !connectionError ? "All changes saved" : "Waiting for database"}</span></section>
      <div className="board-toolbar"><div><h2>Project board</h2><span>{tasks.length} {tasks.length === 1 ? "task" : "tasks"} across 3 stages</span></div><label className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search tasks…" aria-label="Search tasks" />{query && <button className="clear-search" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</label></div>
      <DndContext sensors={sensors} collisionDetection={collisionDetection} onDragStart={(event) => setActiveTask(tasks.find((task) => task.id === event.active.id) ?? null)} onDragEnd={dragEnd} onDragCancel={() => setActiveTask(null)}><div className="board-grid">{COLUMNS.map((column) => <TaskColumn key={column.id} status={column.id} tasks={visibleTasks.filter((task) => task.status === column.id)} onAdd={(status) => setDialog({ task: null, status })} onEdit={(task) => setDialog({ task, status: task.status })} onDelete={setDeleteCandidate} />)}</div><DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" }}>{activeTask && <div className="task-card drag-preview"><span className={`priority priority-${activeTask.priority.toLowerCase()}`}><Flag size={12} />{priorityLabel[activeTask.priority]}</span><p>{activeTask.title}</p>{activeTask.description && <small>{activeTask.description}</small>}</div>}</DragOverlay></DndContext>
      <footer className="page-footer"><span><span className="footer-sparkle">✳</span> Small steps. Real momentum.</span><span>FLOWTASKS <i>·</i> FOCUS ON WHAT MATTERS</span></footer>
    </div>{dialog && <TaskDialog task={dialog.task} initialStatus={dialog.status} onClose={() => setDialog(null)} onSave={saveTask} />}{deleteCandidate && <DeleteTaskDialog task={deleteCandidate} onCancel={() => setDeleteCandidate(null)} onConfirm={deleteTask} busy={deleting} />}
  </main>;
}
