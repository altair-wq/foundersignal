"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { useState } from "react";
import { FileText, LayoutDashboard, FlaskConical, Target, Waypoints, RotateCcw, Radio } from "lucide-react";
import { useWorkspace } from "@/store/use-workspace";
import { useAiStatus } from "@/store/use-ai-status";
import { Button } from "@/components/ui/button";

const WORKSPACE_NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/interviews", label: "Interviews", icon: FileText },
  { href: "/evidence", label: "Evidence Board", icon: Waypoints },
  { href: "/hypotheses", label: "Hypotheses", icon: Target },
];
const RESEARCH_NAV = [{ href: "/evaluation", label: "Evaluation", icon: FlaskConical }];

function NavLink({
  href,
  label,
  icon: Icon,
  exact,
  compact,
}: {
  href: string;
  label: string;
  icon: typeof FileText;
  exact?: boolean;
  compact?: boolean;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "flex items-center gap-2.5 whitespace-nowrap rounded-lg text-sm font-medium transition-colors",
        compact ? "px-3 py-1.5" : "px-3 py-2",
        active ? "bg-ink text-white" : "text-ink-muted hover:bg-surface-muted hover:text-ink",
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      {label}
    </Link>
  );
}

export function ModeIndicator({ className }: { className?: string }) {
  const ai = useAiStatus();
  return (
    <div className={clsx("rounded-lg border border-line bg-surface-muted p-3", className)} data-testid="mode-indicator">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink">
        <Radio className={clsx("h-3.5 w-3.5", ai.configured ? "text-emerald-600" : "text-amber-600")} aria-hidden />
        {ai.loading ? "Checking mode…" : ai.configured ? "AI extraction configured" : "Prepared demo mode"}
      </div>
      <p className="mt-1 text-xs leading-5 text-ink-muted">
        {ai.loading ? "" : ai.message}
        {ai.configured && ai.model ? ` Model: ${ai.model}.` : ""}
      </p>
    </div>
  );
}

export function ResetDemoButton({ size = "sm" }: { size?: "sm" | "md" }) {
  const { actions, interviews } = useWorkspace();
  const [confirming, setConfirming] = useState(false);
  if (interviews.length === 0 && !confirming) {
    return null;
  }
  if (!confirming) {
    return (
      <Button size={size} variant="ghost" onClick={() => setConfirming(true)} className="w-full justify-start">
        <RotateCcw className="h-4 w-4" aria-hidden /> Reset demo
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Button
        size={size}
        variant="danger"
        onClick={() => {
          actions.resetDemo();
          setConfirming(false);
        }}
      >
        Confirm reset
      </Button>
      <Button size={size} variant="ghost" onClick={() => setConfirming(false)}>
        Cancel
      </Button>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-line lg:bg-surface">
      <div className="px-5 pt-6 pb-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink text-white">
            <Waypoints className="h-4 w-4" aria-hidden />
          </span>
          <span className="text-base font-semibold tracking-tight text-ink">FounderSignal</span>
        </Link>
        <p className="mt-2 text-xs leading-5 text-ink-muted">AI customer-discovery copilot. Prototype.</p>
      </div>
      <nav className="flex-1 space-y-6 px-3" aria-label="Main">
        <div>
          <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">Workspace</div>
          <div className="space-y-0.5">
            {WORKSPACE_NAV.map((n) => (
              <NavLink key={n.href} {...n} />
            ))}
          </div>
        </div>
        <div>
          <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">Research</div>
          <div className="space-y-0.5">
            {RESEARCH_NAV.map((n) => (
              <NavLink key={n.href} {...n} />
            ))}
          </div>
        </div>
      </nav>
      <footer className="space-y-3 border-t border-line px-4 py-4">
        <ModeIndicator />
        <p className="px-1 text-[11px] leading-5 text-ink-subtle">
          CP191 Nano Capstone, Minerva University. Turns interview transcripts into source-linked evidence organised
          around explicit business assumptions. Fictional data only.
        </p>
        <ResetDemoButton />
      </footer>
    </aside>
  );
}

/** Compact header used below the lg breakpoint. */
export function MobileNav() {
  return (
    <header className="border-b border-line bg-surface px-4 py-3 lg:hidden">
      <div className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-semibold text-ink">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-ink text-white">
            <Waypoints className="h-3.5 w-3.5" aria-hidden />
          </span>
          FounderSignal
        </Link>
        <ModeIndicatorDot />
      </div>
      <nav className="mt-3 flex gap-1 overflow-x-auto" aria-label="Main">
        {[...WORKSPACE_NAV, ...RESEARCH_NAV].map((n) => (
          <NavLink key={n.href} {...n} compact />
        ))}
      </nav>
    </header>
  );
}

function ModeIndicatorDot() {
  const ai = useAiStatus();
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-muted px-2 py-1 text-[11px] font-medium text-ink-muted">
      <span className={clsx("h-2 w-2 rounded-full", ai.configured ? "bg-emerald-500" : "bg-amber-500")} />
      {ai.configured ? "AI configured" : "Demo mode"}
    </span>
  );
}
