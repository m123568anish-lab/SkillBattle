import {
  Home,
  BookOpen,
  Sword,
  Trophy,
  Bot,
  Calendar,
  BarChart3,
  User,
  Settings,
  Map,
  FileText,
  Mic,
  Medal,
  BriefcaseBusiness,
  Building2,
  ClipboardCheck,
  FileBarChart,
  Layers3,
  ListChecks,
  SearchCheck,
  ShieldCheck,
  UserPlus,
  Users,
  Zap,
  Gamepad2,
  Flame,
  Code2,
  HelpCircle,
  Activity,
  Target,
  Bookmark,
  LucideIcon,
} from "lucide-react";
import type { User as AuthUser } from "@/types/auth";
import { getDashboardPath } from "@/lib/auth-routing";

export interface SidebarItem {
  title: string;
  href: string;
  icon: LucideIcon;
  category: "home" | "compete" | "learn" | "career" | "community" | "account" | "main" | "track" | string;
  badge?: string;
  description?: string;
  children?: SidebarItem[];
}

export interface SidebarCategory {
  id: string;
  label: string;
  items: SidebarItem[];
}

export type PortalKind = "student" | "college" | "company" | "admin";

export interface PortalNavItem {
  title: string;
  href?: string;
  icon: LucideIcon;
  category: string;
  available: boolean;
  badge?: string;
  children?: PortalNavItem[];
}

export function getPortalKind(pathname: string): PortalKind {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/college")) return "college";
  if (pathname.startsWith("/company")) return "company";
  return "student";
}

export function getUserPortalKind(
  user: AuthUser | null | undefined,
  pathname: string,
): PortalKind {
  return getPortalKind(user ? getDashboardPath(user) ?? pathname : pathname);
}

function toPortalItem(item: SidebarItem): PortalNavItem {
  return {
    ...item,
    available: true,
    children: item.children?.map(toPortalItem),
  };
}

const collegeItems: PortalNavItem[] = [
  { title: "Dashboard", href: "/college/dashboard", icon: Home, category: "Overview", available: true },
  { title: "Students", href: "/college/dashboard?view=students", icon: Users, category: "Organization", available: true },
  { title: "Departments", href: "/college/dashboard?view=departments", icon: Building2, category: "Organization", available: true },
  { title: "Batches", href: "/college/dashboard?view=batches", icon: Layers3, category: "Organization", available: true },
  { title: "College Profile", href: "/organization-setup", icon: Building2, category: "Organization", available: true },
  { title: "Assessments", href: "/college/dashboard?view=assessments", icon: ClipboardCheck, category: "Assessment", available: true },
  { title: "Results", href: "/college/dashboard?view=results", icon: FileBarChart, category: "Assessment", available: true },
  { title: "Skill Analytics", href: "/college/dashboard?view=analytics", icon: BarChart3, category: "Insights", available: true },
  { title: "Settings", href: "/settings", icon: Settings, category: "Account", available: true },
];

const companyItems: PortalNavItem[] = [
  { title: "Dashboard", href: "/company/dashboard", icon: Home, category: "Overview", available: true },
  { title: "Jobs", href: "/company/dashboard?view=jobs", icon: BriefcaseBusiness, category: "Hiring", available: true },
  { title: "Create Job", href: "/company/dashboard?view=jobs&action=create", icon: UserPlus, category: "Hiring", available: true },
  { title: "Candidates", href: "/company/dashboard?view=candidates", icon: Users, category: "Hiring", available: true },
  { title: "Shortlisted", href: "/company/dashboard?view=candidates&status=shortlisted", icon: ListChecks, category: "Hiring", available: true },
  { title: "Interviews", href: "/company/dashboard?view=interviews", icon: ClipboardCheck, category: "Hiring", available: true },
  { title: "Discover Candidates", href: "/company/dashboard?view=discover", icon: SearchCheck, category: "Talent", available: true },
  { title: "Assessments", href: "/company/dashboard?view=assessments", icon: ClipboardCheck, category: "Talent", available: true },
  { title: "Hiring Analytics", href: "/company/dashboard?view=analytics", icon: BarChart3, category: "Insights", available: true },
  { title: "Company Profile", href: "/organization-setup", icon: Building2, category: "Organization", available: true },
  { title: "Settings", href: "/settings", icon: Settings, category: "Account", available: true },
];

const adminItems: PortalNavItem[] = [
  { title: "Overview", href: "/admin", icon: Home, category: "Overview", available: true },
  { title: "Daily Challenge", href: "/admin?tab=challenge", icon: Flame, category: "Platform Controls", available: true },
  { title: "User Management", href: "/admin?tab=users", icon: Users, category: "Platform Controls", available: true },
  { title: "System Logs", href: "/admin?tab=logs", icon: FileBarChart, category: "Platform Controls", available: true },
  { title: "Server Health", href: "/admin?tab=server", icon: BarChart3, category: "Platform Controls", available: true },
  { title: "Verification", href: "/admin?tab=verification", icon: ShieldCheck, category: "Platform Controls", available: true },
  { title: "Settings", href: "/admin?tab=settings", icon: Settings, category: "System", available: true },
];

export function getPortalCategories(portal: PortalKind): Array<{ id: string; label: string; items: PortalNavItem[] }> {
  if (portal === "student") {
    return sidebarCategories.map((category) => ({
      ...category,
      items: category.items.map(toPortalItem),
    }));
  }

  const items = portal === "college" ? collegeItems : portal === "company" ? companyItems : adminItems;
  const categoryNames = [...new Set(items.map((item) => item.category))];
  return categoryNames.map((label) => ({
    id: label.toLowerCase().replace(/\s+/g, "-"),
    label,
    items: items.filter((item) => item.category === label),
  }));
}

export function getMobileNavigation(portal: PortalKind): PortalNavItem[] {
  if (portal === "college") {
    return [
      { title: "Home", href: "/college/dashboard", icon: Home, category: "mobile", available: true },
      { title: "Students", href: "/college/dashboard?view=students", icon: Users, category: "mobile", available: true },
      { title: "Assessments", href: "/college/dashboard?view=assessments", icon: ClipboardCheck, category: "mobile", available: true },
      { title: "Placement", href: "/placement", icon: BriefcaseBusiness, category: "mobile", available: true },
      { title: "More", icon: Layers3, category: "mobile", available: true },
    ];
  }

  if (portal === "company") {
    return [
      { title: "Home", href: "/company/dashboard", icon: Home, category: "mobile", available: true },
      { title: "Jobs", href: "/company/dashboard?view=jobs", icon: BriefcaseBusiness, category: "mobile", available: true },
      { title: "Candidates", href: "/company/dashboard?view=candidates", icon: Users, category: "mobile", available: true },
      { title: "Interviews", href: "/company/dashboard?view=interviews", icon: ClipboardCheck, category: "mobile", available: true },
      { title: "More", icon: Layers3, category: "mobile", available: true },
    ];
  }

  if (portal === "admin") {
    return [
      { title: "Home", href: "/admin", icon: Home, category: "mobile", available: true },
      { title: "Users", href: "/admin?tab=users", icon: Users, category: "mobile", available: true },
      { title: "Organizations", href: "/admin?tab=organizations", icon: Building2, category: "mobile", available: true },
      { title: "Security", href: "/admin?tab=security", icon: ShieldCheck, category: "mobile", available: true },
      { title: "More", icon: Layers3, category: "mobile", available: true },
    ];
  }

  return [
    { title: "Home", href: "/dashboard", icon: Home, category: "mobile", available: true },
    { title: "Learn", href: "/practice", icon: BookOpen, category: "mobile", available: true },
    { title: "Arena", href: "/battle", icon: Sword, category: "mobile", available: true },
    { title: "Placement", href: "/placement-studio", icon: BriefcaseBusiness, category: "mobile", available: true },
    { title: "Profile", href: "/profile", icon: User, category: "mobile", available: true },
  ];
}

// ── STRUCTURED PRIMARY NAVIGATION (QUBIRA V3 BRANDED) ──
export const sidebarCategories: SidebarCategory[] = [
  {
    id: "main",
    label: "Main",
    items: [
      { title: "Overview", href: "/dashboard", icon: Home, category: "main" },
      { title: "Placement Studio", href: "/placement-studio", icon: BriefcaseBusiness, category: "main" },
      { title: "Learn", href: "/practice", icon: BookOpen, category: "main", children: [
        { title: "Daily Challenge", href: "/challenge", icon: Flame, category: "main" },
        { title: "Learning Campaign", href: "/campaign", icon: Trophy, category: "main" },
      ] },
      { title: "Battle Arena", href: "/battle", icon: Sword, category: "main", children: [
        { title: "Rankings", href: "/leaderboard", icon: Trophy, category: "main" },
        { title: "Battle History", href: "/battle/history", icon: Activity, category: "main" },
      ] },
      { title: "Practice", href: "/practice/coding", icon: Code2, category: "main", children: [
        { title: "Coding Practice", href: "/practice/coding", icon: Code2, category: "main" },
        { title: "Skill Assessment", href: "/assessments", icon: ClipboardCheck, category: "main" },
        { title: "Saved Items", href: "/practice/saved", icon: Bookmark, category: "main" },
      ] },
      { title: "AI Coach", href: "/coach", icon: Bot, category: "main" },
    ],
  },
  {
    id: "career",
    label: "Growth",
    items: [
      { title: "Career Hub", href: "/career/roadmap", icon: BriefcaseBusiness, category: "career", children: [
        { title: "AI Roadmap", href: "/career/roadmap", icon: Map, category: "career" },
        { title: "Opportunities", href: "/opportunities", icon: BriefcaseBusiness, category: "career" },
      ] },
      { title: "My Progress", href: "/practice/progress", icon: BarChart3, category: "career", children: [
        { title: "Analytics", href: "/analytics", icon: BarChart3, category: "career" },
        { title: "Achievements", href: "/achievements", icon: Medal, category: "career" },
      ] },
      { title: "More", href: "/friends", icon: HelpCircle, category: "career", children: [
        { title: "Friends", href: "/friends", icon: Users, category: "career" },
        { title: "Learning Campaign", href: "/campaign", icon: Trophy, category: "career" },
        { title: "Daily Challenge", href: "/challenge", icon: Flame, category: "career" },
        { title: "Battle History", href: "/battle/history", icon: Activity, category: "career" },
      ] },
    ],
  },
  {
    id: "account",
    label: "Account",
    items: [
      { title: "Settings", href: "/settings", icon: Settings, category: "account" },
      { title: "Help & Support", href: "/support", icon: HelpCircle, category: "account" },
    ],
  },
  {
    id: "account-profile",
    label: "Account",
    items: [
      { title: "Profile", href: "/profile", icon: User, category: "account" },
      { title: "Settings", href: "/settings", icon: Settings, category: "account" },
      { title: "Support", href: "/support", icon: HelpCircle, category: "account" },
    ],
  },
];

export const sidebarItems: SidebarItem[] = sidebarCategories.flatMap((cat) => cat.items);
