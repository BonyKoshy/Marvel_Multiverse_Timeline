import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { cn } from "@/lib/cn";
import { Tooltip } from "./Tooltip";

export interface NavigationItemProps {
  to: string;
  label: string;
  icon: ReactNode;
  count?: number;
  collapsed?: boolean;
  onClick?: () => void;
  end?: boolean;
}

export function NavigationItem({
  to,
  label,
  icon,
  count,
  collapsed = false,
  onClick,
  end,
}: NavigationItemProps) {
  const link = (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      aria-label={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          "group relative flex h-9 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors duration-150",
          collapsed && "justify-center px-0 w-10 mx-auto",
          isActive
            ? "bg-surface-subtle text-content-primary"
            : "text-content-secondary hover:bg-surface-subtle/70 hover:text-content-primary",
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && !collapsed ? (
            <span
              aria-hidden="true"
              className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-accent"
            />
          ) : null}
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex shrink-0 transition-colors",
              isActive
                ? "text-accent"
                : "text-content-muted group-hover:text-content-primary",
            )}
          >
            {icon}
          </span>
          {!collapsed ? (
            <>
              <span className="flex-1 truncate">{label}</span>
              {typeof count === "number" ? (
                <span className="tabular-nums text-xs text-content-muted">
                  {count}
                </span>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </NavLink>
  );

  if (collapsed) {
    return (
      <Tooltip content={label} side="right">
        {link}
      </Tooltip>
    );
  }

  return link;
}
