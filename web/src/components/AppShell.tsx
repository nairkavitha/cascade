import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Home, Network, TrendingUp, FileStack, Sparkles, Inbox, RefreshCw, GitBranch, Plus, Search, Bell, HelpCircle, Clock, Layers, Settings } from "lucide-react";
import { api } from "../api";
import { useUI } from "../store";
import { Avatar } from "./ui/primitives";
import DetailPanel from "./DetailPanel";

const NAV = [
  { to: "/", icon: Home, label: "Home", end: true },
  { to: "/plans", icon: Network, label: "Plans and teams" },
  { to: "/metrics", icon: TrendingUp, label: "Metrics" },
  { to: "/reports", icon: FileStack, label: "Reports" },
  { to: "/requests", icon: Inbox, label: "Requests" },
  { to: "/integrations", icon: RefreshCw, label: "Integrations" },
  { to: "/insights", icon: GitBranch, label: "Insights" },
  { to: "/tapestry", icon: Sparkles, label: "Tapestry AI" },
  { to: "/model", icon: Layers, label: "Strategy model" },
  { to: "/admin", icon: Settings, label: "Administration" },
];

function Rail() {
  return (
    <nav className="group fixed left-0 top-0 h-full bg-indigo-950 text-indigo-100 flex flex-col items-stretch py-3 z-30 transition-all duration-200 w-[60px] hover:w-56 overflow-hidden">
      <div className="flex items-center gap-2 px-4 h-10 mb-3">
        <div className="w-7 h-7 rounded-lg bg-teal-400 flex items-center justify-center text-indigo-950 font-black shrink-0">C</div>
        <span className="font-bold text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition">Cascade</span>
      </div>
      <div className="flex-1 flex flex-col gap-1 px-2">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}
            className={({ isActive }) => `flex items-center gap-3 h-10 px-3 rounded-lg whitespace-nowrap transition ${isActive ? "bg-white/15 text-white" : "hover:bg-white/10"}`}>
            <n.icon size={19} className="shrink-0" />
            <span className="text-sm font-medium opacity-0 group-hover:opacity-100 transition">{n.label}</span>
          </NavLink>
        ))}
      </div>
      <div className="px-2 flex flex-col gap-1 border-t border-white/10 pt-2">
        {[{ icon: HelpCircle, label: "Help" }, { icon: Clock, label: "Recent" }].map((n, i) => (
          <div key={i} className="flex items-center gap-3 h-9 px-3 rounded-lg hover:bg-white/10 cursor-pointer whitespace-nowrap text-indigo-200">
            <n.icon size={18} className="shrink-0" />
            <span className="text-sm opacity-0 group-hover:opacity-100 transition">{n.label}</span>
          </div>
        ))}
      </div>
    </nav>
  );
}

function TopBar() {
  const { data } = useQuery({ queryKey: ["workspace"], queryFn: api.workspace });
  const { cycleName } = useUI();
  const user = data?.currentUser;
  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-6 sticky top-0 z-20">
      <div className="flex items-center gap-3">
        <span className="font-semibold text-slate-800">{data?.workspace?.name ?? "Cascade"}</span>
        <span className="text-xs bg-slate-100 text-slate-500 rounded-md px-2 py-1 font-medium">{cycleName}</span>
      </div>
      <div className="flex items-center gap-3">
        <div className="hidden md:flex items-center gap-2 bg-slate-100 rounded-lg px-3 h-9 w-64 text-slate-400">
          <Search size={16} /><span className="text-sm">Search…</span>
        </div>
        <button className="flex items-center gap-1 bg-teal-500 hover:bg-teal-600 text-white rounded-lg h-9 px-3 text-sm font-semibold"><Plus size={16} /> New</button>
        <button className="relative w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500">
          <Bell size={18} /><span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full" />
        </button>
        <Avatar name={user?.name} size={32} />
      </div>
    </header>
  );
}

export default function AppShell() {
  return (
    <div className="min-h-screen">
      <Rail />
      <div className="pl-[60px]">
        <TopBar />
        <main className="p-6 max-w-[1400px] mx-auto">
          <Outlet />
        </main>
      </div>
      <DetailPanel />
    </div>
  );
}
