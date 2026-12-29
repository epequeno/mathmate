import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { open } from "@tauri-apps/plugin-dialog";
import {
  AlertTriangle,
  Check,
  Folder,
  FolderOpen,
  Plus,
  RefreshCw,
} from "lucide-react";
import { useProjectStore } from "../stores/projectStore";
import { Projects } from "../lib/api";
import type { VaultRef } from "../lib/types";
import ProjectSwitcher from "../components/ProjectSwitcher";

export default function ProjectVaultsPage() {
  const navigate = useNavigate();
  const currentProject = useProjectStore((s) => s.currentProject);
  const projects = useProjectStore((s) => s.projects);
  const loadProjects = useProjectStore((s) => s.loadProjects);
  const addVault = useProjectStore((s) => s.addVault);
  const removeVault = useProjectStore((s) => s.removeVault);
  const setActiveVault = useProjectStore((s) => s.setActiveVault);
  const setCurrentProject = useProjectStore((s) => s.setCurrentProject);

  const [unlinkTarget, setUnlinkTarget] = useState<VaultRef | null>(null);
  const [renameTarget, setRenameTarget] = useState<VaultRef | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [busy, setBusy] = useState(false);

  const vaults = currentProject?.vaults ?? [];
  const activeId = currentProject?.active_vault_id ?? vaults[0]?.id ?? null;

  const handleAddVault = useCallback(async () => {
    if (!currentProject) return;
    try {
      const picked = await open({ multiple: false, directory: true });
      if (typeof picked !== "string") return;
      const name = picked.split(/[\\/]/).filter(Boolean).pop() ?? "Vault";
      await addVault(name, picked, "synapse");
    } catch (err) {
      console.error("[vaults] add failed:", err);
    }
  }, [currentProject, addVault]);

  const handleSwitch = useCallback(
    async (vaultId: string) => {
      await setActiveVault(vaultId);
      navigate("/notes");
    },
    [setActiveVault, navigate],
  );

  const handleUnlink = useCallback(async () => {
    if (!unlinkTarget) return;
    setBusy(true);
    try {
      await removeVault(unlinkTarget.id);
      setUnlinkTarget(null);
    } finally {
      setBusy(false);
    }
  }, [unlinkTarget, removeVault]);

  const handleRename = useCallback(async () => {
    if (!renameTarget || !currentProject || !renameValue.trim()) return;
    setBusy(true);
    try {
      await Projects.renameVault(currentProject.id, renameTarget.id, renameValue.trim());
      await loadProjects();
      const refreshed = useProjectStore.getState().projects.find((p) => p.id === currentProject.id);
      if (refreshed) setCurrentProject(refreshed);
      setRenameTarget(null);
    } finally {
      setBusy(false);
    }
  }, [renameTarget, renameValue, currentProject, loadProjects, setCurrentProject]);

  return (
    <div className="page">
      <div className="page-inner">
        <div className="page-header">
          <div className="page-title-line">
            <h1 className="page-title">Project vaults</h1>
            <span className="page-subtitle">
              {currentProject
                ? `${currentProject.name} · ${vaults.length} linked ${vaults.length === 1 ? "vault" : "vaults"}`
                : "Select a project"}
            </span>
          </div>
          <div className="page-actions">
            <ProjectSwitcher />
            <button type="button" className="btn btn-primary" onClick={() => void handleAddVault()} disabled={!currentProject}>
              <Plus size={15} />
              Add vault
            </button>
          </div>
        </div>

        {!currentProject ? (
          <div className="notes-empty">
            <span className="circle"><Folder size={20} /></span>
            <div style={{ fontSize: 14, fontWeight: 500 }}>No project selected</div>
            <p className="field-caption">Choose or create a project above to manage its vaults.</p>
          </div>
        ) : (
          <div className="vaults-layout">
            <div className="vault-list">
              {vaults.length === 0 ? (
                <div className="vault-link-card" style={{ maxWidth: "none" }}>
                  <span className="badge badge-accent"><Folder size={13} /> No vault linked</span>
                  <h2 style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 500 }}>
                    No vaults linked to {currentProject.name}
                  </h2>
                  <p style={{ fontSize: 14, lineHeight: "21px", color: "var(--color-ink-muted)" }}>
                    A vault is a local folder of Markdown notes. Link one to open it in Notes and Obsidian.
                  </p>
                  <div>
                    <button type="button" className="btn btn-primary" onClick={() => void handleAddVault()}>
                      <FolderOpen size={15} />
                      Add vault
                    </button>
                  </div>
                </div>
              ) : (
                vaults.map((vault) => {
                  const active = vault.id === activeId;
                  return (
                    <div key={vault.id} className="vault-card">
                      <div className="vault-icon"><Folder size={19} /></div>
                      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <span className="vault-card-title">{vault.name}</span>
                          <span className={`badge${active ? " badge-accent" : ""}`}>
                            {active ? "Active" : "Available"}
                          </span>
                        </div>
                        <span className="vault-path" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <Folder size={13} />
                          {vault.path}
                        </span>
                        <span className="field-caption">
                          {vault.kind === "synapse" ? "Local Markdown vault · Obsidian-compatible" : `Vault kind: ${vault.kind}`}
                          {vault.read_only ? " · Read only" : ""}
                        </span>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", paddingTop: 8 }}>
                          {!active && (
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleSwitch(vault.id)}>
                              Make active
                            </button>
                          )}
                          {active && (
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate("/notes")}>
                              Open vault
                            </button>
                          )}
                          <button
                            type="button"
                            className="link-muted"
                            onClick={() => {
                              setRenameTarget(vault);
                              setRenameValue(vault.name);
                            }}
                          >
                            Rename display name
                          </button>
                          <button type="button" className="link" style={{ color: "var(--color-red)", fontSize: 12 }} onClick={() => setUnlinkTarget(vault)}>
                            Unlink…
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <p className="field-caption">
                Renaming changes only the display name in MathMate. The folder path and files stay the same.
              </p>
            </div>

            <aside className="threads-side">
              <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500 }}>How vaults work</div>
              <p className="field-caption" style={{ fontSize: 12.5, lineHeight: "18px" }}>
                Vaults are local folders of Markdown files. MathMate reads and edits files in the folder you
                choose. Notes stay separate from your library and are never uploaded.
              </p>
              <div className="divider" />
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <span className="field-label">Unlink vs delete</span>
                <p className="field-caption" style={{ fontSize: 12.5, lineHeight: "18px" }}>
                  Unlinking removes the folder from this project but keeps every file on disk. Deleting a note
                  is a separate action inside Notes with its own confirmation.
                </p>
              </div>
              <div className="accent-box" style={{ fontSize: 12, lineHeight: "17px" }}>
                <strong>Files stay on disk.</strong> You can link the folder again later.
              </div>
              {projects.length > 1 && (
                <>
                  <div className="divider" />
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <RefreshCw size={13} style={{ color: "var(--color-ink-muted)" }} />
                    <span className="field-caption">Switch projects from the project chip above.</span>
                  </div>
                </>
              )}
            </aside>
          </div>
        )}
      </div>

      {unlinkTarget && (
        <div className="modal-overlay" style={{ position: "fixed" }} onMouseDown={(e) => { if (e.target === e.currentTarget) setUnlinkTarget(null); }}>
          <div className="modal-card" style={{ width: 500 }}>
            <div className="modal-icon"><FolderOpen size={19} /></div>
            <div className="modal-title">Unlink from project?</div>
            <div className="field-caption">{unlinkTarget.name} · {currentProject?.name}</div>
            <p style={{ fontSize: 13.5, lineHeight: "20px" }}>
              Files stay on disk at {unlinkTarget.path}. You can link the folder again later.
            </p>
            <p className="field-caption" style={{ lineHeight: "18px" }}>
              This does not delete any notes. To delete a note, open it in Notes and use Delete note.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn btn-danger" onClick={() => void handleUnlink()} disabled={busy}>
                {busy ? "Unlinking…" : "Unlink"}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setUnlinkTarget(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {renameTarget && (
        <div className="modal-overlay" style={{ position: "fixed" }} onMouseDown={(e) => { if (e.target === e.currentTarget) setRenameTarget(null); }}>
          <div className="modal-card" style={{ width: 420 }}>
            <div className="modal-title">Rename display name</div>
            <p className="field-caption">Only the display name changes in MathMate. The folder path and files stay the same.</p>
            <input
              className="input"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleRename();
                if (e.key === "Escape") setRenameTarget(null);
              }}
            />
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setRenameTarget(null)}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={!renameValue.trim() || busy} onClick={() => void handleRename()}>
                <Check size={14} /> Save name
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
