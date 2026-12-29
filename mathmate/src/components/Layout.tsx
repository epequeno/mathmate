import { useEffect, useRef } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import { useChatStore } from "../stores/chatStore";
import { useConfigStore } from "../stores/configStore";

const NAV = [
  { to: "/desk", label: "Desk", match: ["/", "/desk", "/practice", "/threads"] },
  { to: "/notes", label: "Notes", match: ["/notes"] },
  { to: "/library", label: "Library", match: ["/library"] },
  { to: "/textbooks", label: "Open textbooks", match: ["/textbooks"] },
];

const IMMERSIVE = ["/book", "/settings", "/chat"];

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const restoreLastSession = useChatStore((s) => s.restoreLastSession);
  const loadConfig = useConfigStore((s) => s.loadConfig);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    void loadConfig();
    void restoreLastSession();
  }, [loadConfig, restoreLastSession]);

  useKeyboardShortcuts({});

  const immersive = IMMERSIVE.some(
    (prefix) => location.pathname === prefix || location.pathname.startsWith(prefix + "/"),
  );

  const active = (match: string[]) =>
    match.some((m) =>
      m === "/" ? location.pathname === "/" || location.pathname === "/desk" : location.pathname.startsWith(m),
    );

  return (
    <div className="app-shell">
      {!immersive && (
        <header className="top-nav">
          <Link to="/desk" className="brand">
            MathMate
          </Link>
          <nav className="top-nav-links" aria-label="Main">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`nav-link${active(item.match) ? " active" : ""}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="top-nav-spacer" />
          <div className="top-nav-right">
            <Link to="/memories" className="nav-text-link">
              Memories
            </Link>
            <button
              type="button"
              className="nav-text-link"
              onClick={() => navigate("/settings")}
            >
              Settings
            </button>
          </div>
        </header>
      )}

      <main className="app-main">
        <Outlet
          context={{
            openProjectSettings: () => navigate("/notes/vaults"),
            toggleContextPanel: () => {},
            contextPanelVisible: false,
          }}
        />
      </main>
    </div>
  );
}
