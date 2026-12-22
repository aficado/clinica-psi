import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-10", className)}>
      {children}
    </div>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl", className)}>
      {eyebrow ? (
        <p className="mb-2.5 font-mono text-xs font-medium text-sage">{eyebrow}</p>
      ) : null}
      <h2 className="text-3xl font-semibold leading-[1.06] tracking-[-0.028em] text-ink sm:text-4xl lg:text-[2.85rem]">
        {title}
      </h2>
      {description ? (
        <p className="mt-3.5 text-base leading-relaxed text-ink-soft sm:text-lg">{description}</p>
      ) : null}
    </div>
  );
}

const btnBase =
  "btn inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium transition-all duration-150 active:scale-[0.98]";

export function Button({
  children,
  href,
  onClick,
  type,
  variant = "primary",
  className,
  ariaLabel,
  disabled,
  external,
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
  external?: boolean;
}) {
  const styles = {
    primary: "bg-sage text-white hover:bg-sage-dark",
    secondary: "bg-terracotta text-ink hover:bg-terracotta-dark",
    ghost: "border border-ink/15 bg-white text-ink hover:border-sage hover:text-sage",
  }[variant];

  const cls = cn(btnBase, styles, disabled && "pointer-events-none opacity-50", className);

  if (href) {
    if (external || href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("tel:")) {
      return (
        <a
          href={href}
          target={href.startsWith("http") ? "_blank" : undefined}
          rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
          className={cls}
          aria-label={ariaLabel}
        >
          {children}
        </a>
      );
    }
    return (
      <Link href={href} className={cls} aria-label={ariaLabel}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type ?? "button"}
      onClick={onClick}
      className={cls}
      aria-label={ariaLabel}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function Card({
  children,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "article";
}) {
  return (
    <Tag
      className={cn(
        "rounded-(--radius-card) border border-ink/10 bg-white shadow-[0_1px_2px_rgba(23,34,29,0.05)]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1 text-xs font-medium text-sage-dark",
        className,
      )}
    >
      {children}
    </span>
  );
}

const icons = {
  leaf: "M12 21c-5 0-8-4-8-8 0-5 4-8 8-8 4 0 7 3 7 7 0 4-3 7-7 7zm0 0c0-6 2-9 6-11",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 3.1 4.2 2 2 0 0 1 5 2h3a2 2 0 0 1 2 1.7c.1 1 .5 2 1 2.9a2 2 0 0 1 0 1.9l-1 1a12.5 12.5 0 0 0 6 6l1-1a2 2 0 0 1 1.9 0c.9.5 1.9.9 2.9 1a2 2 0 0 1 1.7 2z",
  mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm0 2l8 6 8-6",
  pin: "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0zm-8 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  clock: "M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zm0-14v5l3 3",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  check: "M20 6 9 17l-5-5",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "M18 6 6 18M6 6l12 12",
  whatsapp:
    "M12 2a10 10 0 0 0-8.6 15L3 21l4.1-1.2A10 10 0 1 0 12 2zm8 10a8 8 0 0 1-11.3-2.4l1.8 2a1.2 1.2 0 0 1 .6 1.2c.4 1.5 1.5 2.6 3 3a1.2 1.2 0 0 1 1.2-.6l2-1.8A8 8 0 0 1 20 12z",
  calendar:
    "M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm3 7h4v4H8zM14 11h4v4h-4z",
  user: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 10a8 8 0 0 1 16 0",
  shield: "M12 22s-8-4-8-10V5l8-3 8 3v7c0 6-8 10-8 10zm-3-10l2 2 4-4",
  download: "M12 3v12m0 0 4-4m-4 4-4-4M4 21h16",
  trash: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14",
  plus: "M12 5v14M5 12h14",
  chevronLeft: "M15 18l-6-6 6-6",
  chevronRight: "M9 18l6-6-6-6",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-2.1 1.6 1.2-1.5 2.6-1.9-.6a6.9 6.9 0 0 1-1.6.9l-.3 2h-3l-.3-2a6.9 6.9 0 0 1-1.6-.9l-1.9.6-1.5-2.6 1.6-1.2a6.4 6.4 0 0 1 0-1.8L5 9.9l1.5-2.6 1.9.6c.5-.4 1-.7 1.6-.9l.3-2h3l.3 2c.6.2 1.1.5 1.6.9l1.9-.6 1.5 2.6-1.6 1.2c.1.6.1 1.2 0 1.8z",
};

export type IconName = keyof typeof icons;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-4 w-4 shrink-0", className)}
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}
