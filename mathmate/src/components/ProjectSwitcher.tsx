import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Check, ChevronDown, Folder, Plus, FolderCog } from "lucide-react";
import { useProjectStore } from "../stores/projectStore";

export default function ProjectSwitcher() {
  const navigate = useNavigate();
  const projects = useProjectStore((s) => s.projects);
  const currentProject = useProjectStore((s) => s.currentProject);
  const setCurrentProject = useProjectStore((s) => s.setCurrentProject);
  const createProject = useProjectStore((s) => s.createProject);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  const switchProject = (id: string) => {
    const project = projects.find((p) => p.id === id);
    if (project) setCurrentProject(project);
    setOpen(false);
  };

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const project = await createProject({ name: trimmed });
    setCurrentProject(project);
    setName("");
    setCreating(false);
    setOpen(false);
  };

  return (
    <div className="project-chip-wrap">
      <button
        type="button"
        className="project-chip"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <Folder size={15} className="folder-icon" strokeWidth={1.7} />
        <span>{currentProject?.name ?? "No project"}</span>
        <ChevronDown size={14} />
      </button>

      {open && (
        <div className="project-menu" role="menu">
          <div className="project-menu-label">Project</div>
          {projects.map((project) => (
            <button
              key={project.id}
              type="button"
              className={`project-menu-item${project.id === currentProject?.id ? " active" : ""}`}
              onClick={() => switchProject(project.id)}
            >
              <BookOpen size={15} strokeWidth={1.6} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {project.name}
              </span>
              {project.id === currentProject?.id && <Check size={14} className="check" />}
            </button>
          ))}
          <div className="project-menu-divider" />
          <button
            type="button"
            className="project-menu-item"
            onClick={() => setCreating(true)}
          >
            <Plus size={15} strokeWidth={1.6} />
            New project…
          </button>
          <button
            type="button"
            className="project-menu-item"
            onClick={() => {
              setOpen(false);
              navigate("/notes/vaults");
            }}
          >
            <FolderCog size={15} strokeWidth={1.6} />
            Manage projects and vaults…
          </button>
        </div>
      )}

      {creating && (
        <div
          className="modal-overlay"
          style={{ position: "fixed" }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCreating(false);
          }}
        >
          <div className="modal-card" style={{ width: 420 }}>
            <div className="modal-title">New project</div>
            <p className="field-caption">
              A project ties together one textbook, its vaults, and its tutor threads.
            </p>
            <input
              className="input"
              autoFocus
              placeholder="Project name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleCreate();
                if (e.key === "Escape") setCreating(false);
              }}
            />
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setCreating(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!name.trim()}
                onClick={() => void handleCreate()}
              >
                Create project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
