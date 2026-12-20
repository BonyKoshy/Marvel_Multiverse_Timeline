import { useState } from "react";
import { BarChart3, Monitor, Moon, MoreHorizontal, Settings, Sun } from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "@/app/ThemeProvider";
import { Button, Drawer } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { ThemePreference } from "@/types/theme";
import { NAV_ITEMS } from "./navigationConfig";

export function BottomNav() {
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  const primaryTabs = NAV_ITEMS.filter((item) => item.section === "primary");
  const isMoreActive = pathname === "/statistics" || pathname === "/settings";

  const handleMoreNavigate = (to: string) => {
    setMoreOpen(false);
    navigate(to);
  };

  const themeChoices: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <>
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-surface pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {primaryTabs.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                    isActive
                      ? "text-accent"
                      : "text-content-muted hover:text-content-primary",
                  )
                }
              >
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate max-w-full px-1">{item.mobileLabel}</span>
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-label="More navigation and theme options"
            aria-expanded={moreOpen}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
              isMoreActive
                ? "text-accent"
                : "text-content-muted hover:text-content-primary",
            )}
          >
            <MoreHorizontal className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <Drawer
        open={moreOpen}
        onOpenChange={setMoreOpen}
        placement="bottom"
        title="More"
        description="Analytics, preferences, and theme settings"
      >
        <div className="space-y-5">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => handleMoreNavigate("/statistics")}
              className={cn(
                "flex w-full h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors",
                pathname === "/statistics"
                  ? "bg-accent-subtle text-accent"
                  : "text-content-primary hover:bg-surface-subtle",
              )}
            >
              <BarChart3 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Statistics</span>
            </button>

            <button
              type="button"
              onClick={() => handleMoreNavigate("/settings")}
              className={cn(
                "flex w-full h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors",
                pathname === "/settings"
                  ? "bg-accent-subtle text-accent"
                  : "text-content-primary hover:bg-surface-subtle",
              )}
            >
              <Settings className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Settings</span>
            </button>
          </div>

          <div className="border-t border-border-subtle pt-4 space-y-2">
            <p className="text-label text-content-muted">Appearance</p>
            <div className="grid grid-cols-3 gap-2">
              {themeChoices.map((choice) => {
                const Icon = choice.icon;
                const active = theme === choice.value;
                return (
                  <Button
                    key={choice.value}
                    variant={active ? "primary" : "secondary"}
                    size="sm"
                    onClick={() => setTheme(choice.value)}
                    leftIcon={<Icon className="h-3.5 w-3.5" strokeWidth={1.75} />}
                  >
                    {choice.label}
                  </Button>
                );
              })}
            </div>
          </div>
        </div>
      </Drawer>
    </>
  );
}
