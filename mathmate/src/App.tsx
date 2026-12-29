import { useEffect, useRef, useState } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { listen } from "@tauri-apps/api/event";
import Layout from "./components/Layout";
import ChatPage from "./pages/ChatPage";
import PracticePage from "./pages/PracticePage";
import VaultPage from "./pages/VaultPage";
import BookPage from "./pages/BookPage";
import OverviewPage from "./pages/OverviewPage";
import SettingsPage from "./pages/SettingsPage";
import SessionManagerPage from "./pages/SessionManagerPage";
import LibraryPage from "./pages/LibraryPage";
import OpenTextbooksPage from "./pages/OpenTextbooksPage";
import ProjectVaultsPage from "./pages/ProjectVaultsPage";
import MemoriesPage from "./pages/MemoriesPage";
import ThreadsPage from "./pages/ThreadsPage";
import { useProjectStore } from "./stores/projectStore";
import { useConfigStore } from "./stores/configStore";
import { useChatStore } from "./stores/chatStore";

export default function App() {
  const navigate = useNavigate();
  const loadProjects = useProjectStore((s) => s.loadProjects);
  const loading = useProjectStore((s) => s.loading);
  const [ready, setReady] = useState(false);
  const unlisteners = useRef<(() => void)[]>([]);

  useEffect(() => {
    const unsub = useConfigStore.subscribe((state) => {
      const fs = state.appConfig?.ui?.font_size;
      if (fs && fs >= 13 && fs <= 21) {
        document.documentElement.style.setProperty("--font-size-body", `${fs}px`);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => setReady(true), 10_000);
    loadProjects()
      .catch(() => {})
      .finally(() => {
        clearTimeout(timeout);
        setReady(true);
      });
  }, []);

  useEffect(() => {
    const setupListener = async () => {
      try {
        const unlisten = await listen<string>("menu-navigate", async (event) => {
          const payload = event.payload;
          if (payload === "settings") navigate("/settings");
          if (payload === "new-session") {
            navigate("/chat");
            useChatStore.getState().newSession();
          }
        });
        unlisteners.current.push(unlisten);
      } catch {
        // Not running in Tauri
      }
    };
    void setupListener();
    return () => {
      for (const fn of unlisteners.current) fn();
      unlisteners.current = [];
    };
  }, [navigate]);

  if (!ready || loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh" }}>
        <div style={{ fontSize: 13, color: "var(--color-ink-muted)" }}>Loading…</div>
      </div>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/desk" element={<OverviewPage />} />
        <Route path="/notes" element={<VaultPage />} />
        <Route path="/notes/vaults" element={<ProjectVaultsPage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/textbooks" element={<OpenTextbooksPage />} />
        <Route path="/book" element={<BookPage />} />
        <Route path="/practice" element={<PracticePage />} />
        <Route path="/memories" element={<MemoriesPage />} />
        <Route path="/threads" element={<ThreadsPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/chat/:sessionId" element={<ChatPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/sessions" element={<SessionManagerPage />} />
        {/* Legacy redirects */}
        <Route path="/vault" element={<Navigate to="/notes" replace />} />
        <Route path="/overview" element={<Navigate to="/desk" replace />} />
        <Route path="/welcome" element={<Navigate to="/desk" replace />} />
        <Route path="*" element={<Navigate to="/desk" replace />} />
      </Route>
    </Routes>
  );
}
