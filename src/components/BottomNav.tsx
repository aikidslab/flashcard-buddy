import { BookOpen, Camera } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

const tabs = [
  { path: "/", icon: BookOpen, label: "단어장", hint: "보관함" },
  { path: "/capture", icon: Camera, label: "촬영", hint: "OCR 만들기" },
];

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <nav className="fixed inset-x-0 bottom-3 z-50 px-4">
      <div className="mx-auto w-full max-w-md rounded-full ios-nav p-2">
        <div className="flex items-center gap-2">
          {tabs.map((tab) => {
            const active = location.pathname === tab.path;
            const Icon = tab.icon;

            return (
              <button
                key={tab.path}
                onClick={() => navigate(tab.path)}
                className={`flex-1 rounded-full px-4 py-2.5 transition-all ${
                  active ? "bg-primary/8 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]" : ""
                }`}
              >
                <div className="flex items-center justify-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    <Icon size={19} strokeWidth={active ? 2.3 : 1.8} />
                  </div>
                  <div className="min-w-0 text-left">
                    <p
                      className={`text-sm font-semibold ${
                        active ? "text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {tab.label}
                    </p>
                    <p className="text-[11px] text-muted-foreground/80">{tab.hint}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
