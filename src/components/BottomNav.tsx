import { Camera, BookOpen, Plus } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

const tabs = [
  { path: "/", icon: BookOpen, label: "단어장" },
  { path: "/capture", icon: Camera, label: "촬영" },
];

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 right-0 ios-nav border-t border-border z-50">
      <div className="flex items-center justify-around h-16 max-w-md mx-auto px-4">
        {tabs.map((tab) => {
          const active = location.pathname === tab.path;
          return (
            <button
              key={tab.path}
              onClick={() => navigate(tab.path)}
              className="flex flex-col items-center gap-0.5 py-1 px-4"
            >
              <tab.icon
                size={24}
                className={active ? "text-accent" : "text-muted-foreground"}
                strokeWidth={active ? 2.2 : 1.5}
              />
              <span
                className={`text-[10px] font-medium ${
                  active ? "text-accent" : "text-muted-foreground"
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
