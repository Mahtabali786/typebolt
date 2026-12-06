import type { ReactNode } from "react";

export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="w-full max-w-sm">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {description && <p className="mt-2 text-sm text-fg-muted">{description}</p>}
      <div className="mt-8">{children}</div>
      {footer && <div className="mt-6 text-sm text-fg-muted">{footer}</div>}
    </div>
  );
}
