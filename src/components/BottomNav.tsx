import { BookOpen, Camera } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

const tabs = [
  { path: "/", icon: BookOpen, label: "단어장" },
  { path: "/capture", icon: Camera, label: "촬영" },
];

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <nav className="fixed inset-x-0 bottom-3 z-50 px-4">
      <div className="mx-auto max-w-sm rounded-full ios-nav p-1.5">
        <div className="grid grid-cols-2 gap-1.5">
          {tabs.map((tab) => {
            const active = location.pathname === tab.path;
            const Icon = tab.icon;

            return (
              <button
                key={tab.path}
                onClick={() => navigate(tab.path)}
                className={`flex items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-medium transition-colors ${
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                <Icon size={17} strokeWidth={active ? 2.4 : 2} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
