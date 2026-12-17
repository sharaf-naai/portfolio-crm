"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";

type Content = { children?: ReactNode };
type Tone = "lime" | "lav" | "peach" | "mint" | "danger" | "neutral";

const icons: Record<string, string> = {
  dashboard: "M3 3h7v8H3z M14 3h7v5h-7z M3 15h7v6H3z M14 12h7v9h-7z",
  leads: "M3 4h18l-7 9v6l-4 2v-8z",
  clients: "M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4a3 3 0 0 1 0 6 M17 13q5 1 5 7",
  calendar: "M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4 M8 15h1 M14 15h1",
  tasks: "M20 11v9H4V4h11 M9 10l4 4 9-10",
  reports: "M3 3v18h18 M8 16v-5 M13 16V5 M18 16V9",
  settings: "M2 7h5m4 0h11 M2 17h11m4 0h5 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  menu: "M3 5h18 M3 12h18 M3 19h18",
};

export function Icon({ name }: { name: string }) {
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name] ?? icons.dashboard} /></svg>;
}

export function Wordmark() {
  return <span className="wordmark">
    <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
      {Array.from({length: 10}, (_, i) => <rect key={i} x="15.5" width="5" height="13" rx="2" transform={`rotate(${i * 36} 18 18)`} />)}
    </svg>
    <span>Client<span>OS</span></span>
  </span>;
}

type ShellProps = Content & {
  agency: string;
  name: string;
  role: string;
  navigation: readonly {href: string; label: string}[];
  userMenu?: ReactNode;
  search?: ReactNode;
  notifications?: ReactNode;
};

export function WorkspaceShell({agency, name, role, navigation, userMenu, search, notifications, children}: ShellProps) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = navigation.find(({href}) => path === href || path.startsWith(href + "/"));
  const links = <nav aria-label="Workspace" className="workspace-nav">
    {navigation.map(({href,label}) => <Link key={href} href={href} aria-current={href === active?.href ? "page" : undefined} onClick={() => setOpen(false)}>
      <Icon name={href.split("/")[1]} />{label}
    </Link>)}
  </nav>;
  return <div className="workspace">
    <a href="#content" className="skip">Skip to main content</a>
    <aside className="rail">
      <Wordmark />
      <div className="agency"><Avatar name={agency} /><strong>{agency}</strong></div>
      <span className="eyebrow">Workspace</span>
      {links}
      <div className="identity"><Avatar name={name} /><div><strong>{name}</strong><br /><small>{role}</small></div></div>
    </aside>
    <div className="workspace-body">
      <header className="workspace-top">
        <Button className="menu-trigger" aria-label="Open navigation" aria-haspopup="dialog" variant="secondary" onClick={() => setOpen(true)}><Icon name="menu" /></Button>
        <div className="trail"><span>{agency} &nbsp; / &nbsp; </span><strong>{active?.label ?? "Workspace"}</strong></div>
        <div className="row top-slots">{search}{notifications}{userMenu}</div>
      </header>
      <main id="content" tabIndex={-1}>{children}</main>
    </div>
    <Drawer title="ClientOS" open={open} onClose={() => setOpen(false)}>
      <p>{agency}</p>{links}<p>{name} · {role}</p>
    </Drawer>
  </div>;
}

type ButtonProps = ComponentProps<"button"> & {variant?: "primary" | "secondary" | "dark" | "danger" | "ghost"};
export function Button({variant="primary", className="", ...props}: ButtonProps) {
  return <button type="button" className={`btn ${variant} ${className}`} {...props} />;
}

type InputProps = ComponentProps<"input"> & {label: string};
export function Input({label,...props}: InputProps) {
  return <label className="field">{label}<input {...props} /></label>;
}
export function Search(props: InputProps) {
  return <Input {...props} type="search" />;
}
export function Select({label,...props}: ComponentProps<"select"> & {label: string}) {
  return <label className="field">{label}<select {...props} /></label>;
}
export function Card({className="",...props}: ComponentProps<"section">) {
  return <section className={`card ${className}`} {...props} />;
}
export function Badge({tone="neutral",children}: Content & {tone?: Tone}) {
  return <span className={`badge tone-${tone}`}>{children}</span>;
}
const stages: Record<string,Tone> = {new:"lav", qualified:"peach", proposal:"lime", won:"mint", lost:"neutral"};
export function StageBadge({stage}: {stage: string}) {
  const key = stage.toLowerCase();
  return <Badge tone={stages[key]}>{key.charAt(0).toUpperCase() + key.slice(1)}</Badge>;
}
export function Avatar({name}: {name: string}) {
  return <span className="initials" aria-hidden="true">{name.trim().split(/\s+/).slice(0,2).map(s => s[0]).join("").toUpperCase()}</span>;
}

type DialogProps = Content & {open: boolean; title: string; onClose: () => void};
export function Dialog({open,title,onClose,children,drawer=false}: DialogProps & {drawer?:boolean}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const element = ref.current!;
    if (open) element.showModal();
    return () => element.close();
  }, [open]);
  return <dialog ref={ref} className={drawer ? "panel drawer" : "panel"} aria-labelledby={heading} onCancel={event => {event.preventDefault(); onClose();}}>
    <div className="page-head"><h2 id={heading}>{title}</h2><Button aria-label="Close" variant="ghost" onClick={onClose}>✕</Button></div>
    {open && children}
  </dialog>;
}
export function Drawer(props: DialogProps) {
  return <Dialog {...props} drawer />;
}

export function Tabs<T extends string>({label, options, value, onChange}: {label: string; options: readonly T[]; value: T; onChange: (value:T)=>void}) {
  return <div className="tabs" role="group" aria-label={label}>
    {options.map(option => <button type="button" key={option} aria-pressed={value === option} onClick={() => onChange(option)}>{option}</button>)}
  </div>;
}
export function Table({label,children}: Content & {label:string}) {
  return <div tabIndex={0} role="region" aria-label={label} className="table-wrap"><table aria-label={label}>{children}</table></div>;
}
export function Chart({title,children}: Content & {title: string}) {
  return <figure className="chart"><figcaption>{title}</figcaption>{children}</figure>;
}
export function Skeleton() {
  return <div className="skeleton" role="status">Loading…</div>;
}
export function EmptyState({title,children}: Content & {title:string}) {
  return <div className="empty-state"><h3>{title}</h3>{children}</div>;
}
export function InlineAlert({children}: Content) {
  return <div role="alert" className="inline-alert">{children}</div>;
}
export function Toast({message,onClose}: {message:string;onClose:()=>void}) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onClose, 6000);
    return () => clearTimeout(timer);
  },[message,onClose]);
  return <div role="status">{message && <div className="toast">{message}<Button variant="ghost" aria-label="Dismiss" onClick={onClose}>✕</Button></div>}</div>;
}
export function MetricCard({label,value,tone,children}: Content & {label:string;value:ReactNode;tone?:Tone}) {
  return <Card className="metric"><div><Badge tone={tone}>{label}</Badge></div><strong>{value}</strong>{children}</Card>;
}
export function ActivityList({children}: Content) {
  return <ol className="activity-list">{children}</ol>;
}
export function DataRow({children}: Content) {
  return <div className="data-row">{children}</div>;
}
