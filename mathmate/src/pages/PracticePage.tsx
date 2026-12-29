import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronRight,
  Folder,
  Lightbulb,
  Lock,
  RefreshCw,
} from "lucide-react";
import { ProblemBank } from "../lib/api/problemBank";
import { generateHintLadder } from "../lib/hintLadder";
import { useChatStore } from "../stores/chatStore";
import { useConfigStore } from "../stores/configStore";
import { useProjectStore } from "../stores/projectStore";
import { renderMarkdown } from "../lib/renderMarkdown";
import { sanitize } from "../lib/sanitize";
import type { AttemptOutcome, CompProblem, ProblemAttempt } from "../lib/types";
import ProjectSwitcher from "../components/ProjectSwitcher";
import { formatRelativeTime } from "../lib/format";

const HINT_TITLES = [
  "Where to start",
  "Structure",
  "Key idea",
  "Setup and factorization",
];

function difficultyLabel(value: string): string {
  if (value === "UsamoEasy") return "USAMO Easy";
  if (value === "UsamoHard") return "USAMO Hard";
  if (value === "ImoEasy") return "IMO Easy";
  if (value === "ImoHard") return "IMO Hard";
  if (value === "Aime") return "AIME";
  if (value === "Amc") return "AMC";
  return value;
}

export default function PracticePage() {
  const navigate = useNavigate();
  const currentProject = useProjectStore((s) => s.currentProject);
  const providers = useConfigStore((s) => s.providers);
  const setInputText = useChatStore((s) => s.setInputText);

  const [problems, setProblems] = useState<CompProblem[]>([]);
  const [attempts, setAttempts] = useState<ProblemAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [attempt, setAttempt] = useState("");
  const [attemptSubmitted, setAttemptSubmitted] = useState(false);
  const [hints, setHints] = useState<string[]>([]);
  const [hintsRevealed, setHintsRevealed] = useState(0);
  const [hintLoading, setHintLoading] = useState(false);
  const [hintError, setHintError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<AttemptOutcome | null>(null);
  const [savedToVault, setSavedToVault] = useState(false);
  const [savedAttempt, setSavedAttempt] = useState(false);
  const [saveToVault, setSaveToVault] = useState(true);

  const activeVault = useMemo(() => {
    if (!currentProject) return null;
    return currentProject.vaults.find((v) => v.id === currentProject.active_vault_id) ?? currentProject.vaults[0] ?? null;
  }, [currentProject]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [rows, log] = await Promise.all([
        ProblemBank.list({ limit: 40 }).catch(() => []),
        ProblemBank.listAttempts().catch(() => []),
      ]);
      setProblems(rows ?? []);
      setAttempts(log ?? []);
      const first = rows?.[0]?.id ?? null;
      setSelectedId((current) => (current && rows?.some((r) => r.id === current) ? current : first));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setSaveToVault(Boolean(activeVault));
  }, [activeVault?.id]);

  const selected = problems.find((p) => p.id === selectedId) ?? problems[0] ?? null;
  const selectedAttempts = useMemo(
    () => attempts.filter((a) => a.problem_id === selectedId),
    [attempts, selectedId],
  );

  const resetAttemptState = useCallback(() => {
    setAttempt("");
    setAttemptSubmitted(false);
    setHints([]);
    setHintsRevealed(0);
    setHintError(null);
    setOutcome(null);
    setSavedToVault(false);
    setSavedAttempt(false);
  }, []);

  const selectProblem = (id: string) => {
    setSelectedId(id);
    resetAttemptState();
  };

  const generateHints = useCallback(async () => {
    if (!selected || hintLoading) return;
    const provider = providers[0];
    if (!provider) {
      setHintError("Configure a provider in Settings to generate hints.");
      return;
    }
    setHintLoading(true);
    setHintError(null);
    try {
      const store = useChatStore.getState();
      const model = store.model || store.currentSession?.header.model || provider.default_model || "";
      const result = await generateHintLadder(selected.statement, attempt.trim(), model, provider);
      setHints(result.hints);
      setHintsRevealed(1);
    } catch (err) {
      setHintError(err instanceof Error ? err.message : String(err));
    } finally {
      setHintLoading(false);
    }
  }, [selected, providers, hintLoading, attempt]);

  const handleSubmitAttempt = useCallback(() => {
    if (!attempt.trim()) {
      setHintError("Write something you have tried first — even “I don’t know where to start” counts.");
      return;
    }
    setAttemptSubmitted(true);
    setHintError(null);
    if (hints.length === 0) {
      void generateHints();
    }
  }, [attempt, hints.length, generateHints]);

  const handleRevealHint = useCallback(() => {
    if (!attemptSubmitted) return;
    if (hints.length === 0) {
      void generateHints();
      return;
    }
    if (hintsRevealed < hints.length) setHintsRevealed((n) => n + 1);
  }, [attemptSubmitted, hints.length, hintsRevealed, generateHints]);

  const persistAttempt = useCallback(
    async (result: AttemptOutcome) => {
      if (!selected || !currentProject) return;
      const now = new Date().toISOString();
      const record: ProblemAttempt = {
        problem_id: selected.id,
        session_id: crypto.randomUUID(),
        timestamp: now,
        elapsed_seconds: 0,
        outcome: result,
        hints_used: hintsRevealed,
        notes: attempt.trim(),
      };
      try {
        await ProblemBank.saveAttempt(record);
        setSavedAttempt(true);
        setAttempts((prev) => [record, ...prev]);
        if (saveToVault && activeVault) {
          await ProblemBank.saveAttemptNote({
            problemId: selected.id,
            source: selected.source,
            year: selected.year,
            number: selected.number,
            difficulty: selected.difficulty,
            topics: selected.topics,
            statement: selected.statement,
            outcome: result,
            hintsUsed: hintsRevealed,
            elapsedSeconds: 0,
            notes: attempt.trim() || "(no notes recorded)",
            vaultPath: activeVault.path,
          });
          setSavedToVault(true);
        }
      } catch (err) {
        console.error("[practice] failed to save attempt:", err);
      }
    },
    [selected, currentProject, hintsRevealed, attempt, saveToVault, activeVault],
  );

  const handleSolved = useCallback(() => {
    if (!selected) return;
    setOutcome("Solved");
    void persistAttempt("Solved");
  }, [selected, persistAttempt]);

  const handleStuck = useCallback(() => {
    if (!selected) return;
    setOutcome("Stuck");
    if (hints.length > 0) setHintsRevealed(hints.length);
    void persistAttempt("Stuck");
  }, [selected, hints.length, persistAttempt]);

  const handleAskTutor = useCallback(() => {
    if (!selected) return;
    setInputText(`Help me get started on this problem:\n\n${selected.statement}`);
    navigate("/chat");
  }, [selected, setInputText, navigate]);

  const selectedLabel = selected
    ? selected.source === "Custom"
      ? `Problem ${selected.number}`
      : `${selected.source} ${selected.year}, Problem ${selected.number}`
    : "No problem selected";

  return (
    <div className="page" style={{ paddingBottom: 12 }}>
      <div className="page-inner" style={{ flex: 1, minHeight: 0 }}>
        <div className="page-header">
          <div className="page-title-line">
            <h1 className="page-title">Practice</h1>
            <span className="page-subtitle">Revisit problems without opening a book.</span>
          </div>
          <div className="page-actions">
            <button type="button" className="link" onClick={() => navigate("/desk")}>Back to Desk →</button>
            <ProjectSwitcher />
          </div>
        </div>

        <div className="practice-layout">
          <aside className="practice-side">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500 }}>Revisit</h2>
              <button type="button" className="link-muted" onClick={() => void load()}>
                <RefreshCw size={12} /> Refresh
              </button>
            </div>

            {loading ? (
              <div className="field-caption">Loading problems…</div>
            ) : loadError ? (
              <div className="error-box" style={{ fontSize: 12 }}>{loadError}</div>
            ) : problems.length === 0 ? (
              <div className="notes-empty">
                <span className="circle"><Lightbulb size={19} /></span>
                <div style={{ fontSize: 14, fontWeight: 500 }}>No practice problems yet</div>
                <p className="field-caption">Problems available in the problem bank will appear here.</p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
                  <RefreshCw size={13} /> Refresh
                </button>
              </div>
            ) : (
              problems.slice(0, 12).map((problem) => {
                const past = attempts.filter((a) => a.problem_id === problem.id);
                const solved = past.some((a) => a.outcome === "Solved");
                const active = problem.id === selected?.id;
                const label = problem.source === "Custom" ? `Problem ${problem.number}` : `${problem.source} ${problem.year}, Problem ${problem.number}`;
                return (
                  <button
                    key={problem.id}
                    type="button"
                    className={`problem-card${active ? " active" : ""}`}
                    onClick={() => selectProblem(problem.id)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ fontFamily: "var(--font-display)", fontSize: 15, fontWeight: 500, lineHeight: "21px" }}>
                        {label}
                      </span>
                      {active && <span className="link" style={{ fontSize: 11 }}>Selected</span>}
                    </div>
                    <span className="field-caption">
                      {problem.topics.join(", ") || "Mathematics"} · {difficultyLabel(problem.difficulty)}
                    </span>
                    <span className="field-caption">
                      {past.length > 0
                        ? `${solved ? "Previously solved" : "Attempted"} · ${past[0].hints_used} hint${past[0].hints_used === 1 ? "" : "s"} used · ${formatRelativeTime(past[0].timestamp)}`
                        : "Not started"}
                    </span>
                    {solved && (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, paddingTop: 2, fontSize: 11.5, fontWeight: 500, color: "var(--color-accent)" }}>
                        <RefreshCw size={12} /> Fresh attempt available
                      </span>
                    )}
                  </button>
                );
              })
            )}

            <div className="accent-box" style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, lineHeight: "17px" }}>
              <Lightbulb size={14} style={{ color: "var(--color-accent)", flexShrink: 0, marginTop: 2 }} />
              Practice works without a book open. You can also start from a problem in your book or from “Try a problem independently” on Desk.
            </div>
            <p className="field-caption" style={{ fontSize: 11.5 }}>
              No streaks, scores or mastery estimates. History only helps you find the problem again.
            </p>
          </aside>

          {selected ? (
            <section className="practice-card">
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <h2 style={{ fontFamily: "var(--font-display)", fontSize: 21, fontWeight: 500, lineHeight: "28px" }}>
                    Fresh attempt · {selectedLabel}
                  </h2>
                  <div className="field-caption" style={{ paddingTop: 2 }}>
                    {selected.topics.join(", ") || "Mathematics"} · {difficultyLabel(selected.difficulty)}
                  </div>
                </div>
                <button type="button" className="link" onClick={() => navigate("/desk")}>Exit to Desk →</button>
              </div>

              <div className="muted-box" style={{ padding: "12px 14px" }}>
                <div
                  className="markdown-body"
                  style={{ fontFamily: "var(--font-display)", fontSize: 15.5, lineHeight: "23px" }}
                  dangerouslySetInnerHTML={{ __html: sanitize(renderMarkdown(selected.statement)) }}
                />
              </div>

              <div className="stepper">
                <span className="stepper-step active"><span className="stepper-dot active" /> Attempt</span>
                <span className="stepper-line" />
                <span className={`stepper-step${attemptSubmitted ? " active" : ""}`}><span className={`stepper-dot${attemptSubmitted ? " active" : ""}`} /> Hints</span>
                <span className="stepper-line" />
                <span className={`stepper-step${outcome ? " active" : ""}`}><span className={`stepper-dot${outcome ? " active" : ""}`} /> Done</span>
              </div>

              {outcome ? (
                <div className="accent-box" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 500 }}>
                    <span style={{ width: 22, height: 22, borderRadius: "50%", background: "var(--color-accent)", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                      <Check size={13} />
                    </span>
                    {outcome === "Solved" ? "Solved" : "Solution revealed"}
                  </div>
                  <div style={{ fontSize: 12.5, lineHeight: "18px" }}>
                    {savedAttempt ? "Attempt saved to your practice log." : "Saving attempt…"}
                    {savedToVault && activeVault ? ` Saved to ${activeVault.name}${currentProject?.vaults.some((v) => v.id === activeVault.id) ? "" : ""}.` : ""}
                    {savedToVault ? " Hint history and timing are not included." : ""}
                  </div>
                  {selected.solution_sketch && outcome === "Stuck" && (
                    <div className="markdown-body" style={{ fontSize: 13.5, lineHeight: "20px" }}>
                      <div dangerouslySetInnerHTML={{ __html: sanitize(renderMarkdown(selected.solution_sketch)) }} />
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 10, alignItems: "center", paddingTop: 4, flexWrap: "wrap" }}>
                    <button type="button" className="btn btn-secondary" onClick={resetAttemptState}>
                      <RefreshCw size={14} /> Try a fresh attempt
                    </button>
                    <button type="button" className="link" onClick={() => navigate("/desk")}>Back to Desk →</button>
                  </div>
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 18, fontFamily: "var(--font-display)", fontWeight: 500, lineHeight: "24px" }}>
                    What have you tried?
                  </div>
                  <div className="attempt-box">
                    <textarea
                      value={attempt}
                      onChange={(e) => setAttempt(e.target.value)}
                      placeholder="Write your setup, observations, or partial work…"
                      aria-label="Your attempt"
                    />
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span className="field-caption" style={{ fontSize: 11.5 }}>
                        Draft kept · no timer or score
                      </span>
                      <span className="field-caption" style={{ fontSize: 11.5 }}>
                        {hintsRevealed} of 4 hints revealed
                      </span>
                    </div>
                  </div>

                  {hintError && (
                    <div className="error-box" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                      <AlertTriangle size={14} style={{ color: "var(--color-red)" }} />
                      {hintError}
                    </div>
                  )}

                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <button type="button" className="btn btn-primary" onClick={handleSubmitAttempt} disabled={hintLoading}>
                      {hintLoading ? "Checking…" : "Check my work"}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={handleSolved}>I solved it</button>
                    <button type="button" className="btn btn-secondary" onClick={handleStuck}>I’m stuck</button>
                    <button
                      type="button"
                      className="link"
                      style={{ fontSize: 12 }}
                      onClick={() => {
                        setAttempt("I don’t know where to start.");
                        setAttemptSubmitted(true);
                        if (hints.length === 0) void generateHints();
                      }}
                    >
                      I don’t know where to start
                    </button>
                  </div>

                  <div className="card" style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 500 }}>Hints</span>
                      <span className="field-caption" style={{ fontSize: 11.5 }}>
                        {!attemptSubmitted
                          ? "Locked until you submit an attempt"
                          : hints.length === 0
                            ? "Ready to generate"
                            : `${hintsRevealed} of ${hints.length} revealed · one step at a time`}
                      </span>
                    </div>

                    {!attemptSubmitted ? (
                      <div className="muted-box" style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: "var(--color-ink-muted)" }}>
                        {HINT_TITLES.map((title, i) => (
                          <div key={title} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <Lock size={13} />
                            H{i + 1} · {title}
                          </div>
                        ))}
                      </div>
                    ) : hints.length === 0 ? (
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <span className="field-caption">Need a nudge?</span>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void generateHints()} disabled={hintLoading}>
                          {hintLoading ? "Generating hints…" : "Reveal H1 · Where to start"}
                        </button>
                      </div>
                    ) : (
                      <>
                        {Array.from({ length: hintsRevealed }, (_, i) => (
                          <div key={i} className="hint-card">
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <span className="field-label" style={{ color: "var(--color-accent)" }}>H{i + 1}</span>
                              <span style={{ fontSize: 12.5, fontWeight: 500 }}>{HINT_TITLES[i] ?? "Hint"}</span>
                            </div>
                            <div className="markdown-body" style={{ fontSize: 13, lineHeight: "19px", color: "var(--color-ink-muted)" }}>
                              <div dangerouslySetInnerHTML={{ __html: sanitize(renderMarkdown(hints[i] ?? "")) }} />
                            </div>
                          </div>
                        ))}
                        {hintsRevealed < hints.length && (
                          <button type="button" className="btn btn-secondary btn-sm" style={{ alignSelf: "flex-start" }} onClick={handleRevealHint}>
                            <ChevronRight size={13} />
                            Reveal H{hintsRevealed + 1} · {HINT_TITLES[hintsRevealed] ?? "Next hint"}
                          </button>
                        )}
                      </>
                    )}
                    <p className="field-caption" style={{ fontSize: 11.5 }}>
                      Later hints stay collapsed until you ask for the next step.
                    </p>
                  </div>

                  <div className="accent-box" style={{ display: "flex", alignItems: "center", gap: 8, paddingBlock: 9, paddingInline: 11 }}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={saveToVault}
                      disabled={!activeVault}
                      onClick={() => setSaveToVault((v) => !v)}
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 4,
                        border: "1px solid var(--color-accent)",
                        background: saveToVault && activeVault ? "var(--color-accent)" : "transparent",
                        color: "#fff",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {saveToVault && activeVault ? <Check size={12} /> : null}
                    </button>
                    <span style={{ flex: 1, fontSize: 12.5, fontWeight: 500 }}>
                      {activeVault ? `Save this attempt to ${activeVault.name} when I finish` : "No vault linked — attempt stays in practice log only"}
                    </span>
                    {activeVault && (
                      <span className="field-caption" style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5 }}>
                        <Folder size={13} style={{ color: "var(--color-accent)" }} />
                        {currentProject?.name} · {activeVault.name}
                      </span>
                    )}
                  </div>
                </>
              )}
            </section>
          ) : (
            <section className="practice-card">
              <div className="notes-empty" style={{ flex: 1 }}>
                <span className="circle"><Lightbulb size={19} /></span>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 500 }}>Pick a problem to revisit</div>
                <p className="field-caption">Or ask the tutor without a book.</p>
                <button type="button" className="btn btn-secondary" onClick={handleAskTutor}>
                  Ask a question <ArrowRight size={14} />
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
