import {
  BarChart3,
  CheckSquare,
  Compass,
  GitCommitVertical,
  LayoutDashboard,
  Settings,
  type LucideIcon,
} from "lucide-react";
import type { AppRoute } from "@/types/ui";

export interface NavItemConfig {
  to: AppRoute;
  label: string;
  mobileLabel: string;
  icon: LucideIcon;
  section: "primary" | "secondary" | "footer";
  end?: boolean;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    to: "/",
    label: "Dashboard",
    mobileLabel: "Home",
    icon: LayoutDashboard,
    section: "primary",
    end: true,
  },
  {
    to: "/watchlist",
    label: "Watchlist",
    mobileLabel: "Watchlist",
    icon: CheckSquare,
    section: "primary",
  },
  {
    to: "/timeline",
    label: "Timeline",
    mobileLabel: "Timeline",
    icon: GitCommitVertical,
    section: "primary",
  },
  {
    to: "/explore",
    label: "Explore",
    mobileLabel: "Explore",
    icon: Compass,
    section: "primary",
  },
  {
    to: "/statistics",
    label: "Statistics",
    mobileLabel: "Stats",
    icon: BarChart3,
    section: "secondary",
  },
  {
    to: "/settings",
    label: "Settings",
    mobileLabel: "Settings",
    icon: Settings,
    section: "footer",
  },
];

export const ROUTE_TITLES: Record<AppRoute, string> = {
  "/": "Dashboard",
  "/watchlist": "My Watchlist",
  "/timeline": "Chronological Timeline",
  "/explore": "Explore Canon",
  "/statistics": "Viewing Statistics",
  "/settings": "Settings",
};
