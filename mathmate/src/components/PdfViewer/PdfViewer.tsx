/**
 * PdfViewer — Reading Desk reader shell.
 * Owns page navigation, zoom, capture region, contents rail and the optional
 * single right rail shared by Contents, Notes and Tutor.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  List,
  MessageSquare,
  X,
} from "lucide-react";
import { usePdfRenderer } from "../../hooks/usePdfRenderer";
import type { PdfBookmark } from "../../hooks/usePdfRenderer";
import { usePdfRegionSelect } from "../../hooks/usePdfRegionSelect";
import { useTextbookIndexer } from "../../hooks/useTextbookIndexer";
import { PdfPageCanvas } from "./PdfPageCanvas";
import { PdfRegionHighlight } from "./PdfRegionHighlight";
import styles from "./PdfViewer.module.css";
import { useConfigStore } from "../../stores/configStore";

export type ReaderPanel = "Contents" | "Notes" | "Tutor" | null;

interface PdfViewerProps {
  pdfUrl: string | null;
  projectId?: string;
  textbookId?: string;
  textbookTitle?: string;
  projectName?: string;
  onCapture: (base64: string, mime: string) => void;
  onError: (msg: string | null) => void;
  onBack?: () => void;
  activePanel: ReaderPanel;
  onPanelChange: (panel: ReaderPanel) => void;
  notesRail?: ReactNode;
  tutorRail?: ReactNode;
  onPageChange?: (pageNumber: number, numPages: number) => void;
  /** Called with selected PDF text and the current page when quoting to chat */
  onQuote?: (text: string, pageNumber: number) => void;
}

function useFitWidth(
  ref: React.RefObject<HTMLDivElement | null>,
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  scale: number,
  setScale: (s: number) => void,
) {
  const fitWidthRef = useRef(false);

  const applyFitWidth = useCallback(() => {
    const container = ref.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    fitWidthRef.current = true;
    const availableWidth = Math.min(container.clientWidth - 48, 780);
    if (availableWidth <= 0) return;
    const cssWidth = parseFloat(canvas.style.width);
    if (!cssWidth || cssWidth <= 0) return;
    setScale((availableWidth / cssWidth) * scale);
  }, [ref, canvasRef, scale, setScale]);

  useEffect(() => {
    if (!fitWidthRef.current) return;
    const container = ref.current;
    if (!container) return;
    const observer = new ResizeObserver(() => applyFitWidth());
    observer.observe(container);
    return () => observer.disconnect();
  }, [ref, applyFitWidth]);

  return { fitWidthRef, applyFitWidth };
}

export default function PdfViewer({
  pdfUrl,
  projectId,
  textbookId,
  textbookTitle,
  projectName,
  onCapture,
  onError,
  onBack,
  activePanel,
  onPanelChange,
  notesRail,
  tutorRail,
  onPageChange,
  onQuote,
}: PdfViewerProps) {
  const theme = useConfigStore((s) => s.theme);
  const bookPositions = useConfigStore((s) => s.appConfig?.ui?.book_positions);
  const savedPosition = projectId ? bookPositions?.[projectId] : undefined;
  const configLoaded = useConfigStore((s) => s.appConfig !== null);
  const initialPage = savedPosition?.page ?? 1;
  const initialScale = savedPosition?.zoom ?? 1.0;

  const {
    canvasRef,
    textLayerRef,
    pdfDocument,
    numPages,
    pageNumber,
    scale,
    rendering,
    loading,
    bookmarks,
    loadingBookmarks,
    error: renderError,
    goToPage,
    setScale,
    zoomIn,
    zoomOut,
  } = usePdfRenderer(pdfUrl, initialPage, initialScale);

  const containerRef = useRef<HTMLDivElement>(null);
  const restoredForProject = useRef<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [fitMode, setFitMode] = useState<"width" | "page" | "custom">("custom");
  const [pageInput, setPageInput] = useState("");
  const [pageError, setPageError] = useState<string | null>(null);

  const dark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches);

  useEffect(() => {
    if (!projectId || !savedPosition || !pdfDocument) return;
    if (restoredForProject.current === projectId) return;
    restoredForProject.current = projectId;
    goToPage(savedPosition.page);
    setScale(savedPosition.zoom);
  }, [projectId, savedPosition, pdfDocument, goToPage, setScale]);

  useEffect(() => {
    onPageChange?.(pageNumber, numPages);
  }, [pageNumber, numPages, onPageChange]);

  useEffect(() => {
    if (!projectId || !pdfUrl || !configLoaded) return;
    const stored = useConfigStore.getState().appConfig?.ui?.book_positions?.[projectId];
    if (stored) {
      if (restoredForProject.current !== projectId) return;
      if (stored.page === pageNumber && Math.abs(stored.zoom - scale) < 0.001) return;
    } else if (pageNumber === 1 && Math.abs(scale - 1) < 0.001) {
      return;
    }
    const timer = window.setTimeout(() => {
      const state = useConfigStore.getState();
      const positions = state.appConfig?.ui?.book_positions ?? {};
      void state.updateUiConfig({
        book_positions: { ...positions, [projectId]: { page: pageNumber, zoom: scale } },
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [pageNumber, scale, projectId, pdfUrl, configLoaded]);

  useEffect(() => {
    onError(renderError);
  }, [renderError, onError]);

  const { fitWidthRef, applyFitWidth } = useFitWidth(containerRef, canvasRef, scale, setScale);

  const handleFitWidth = useCallback(() => {
    setFitMode("width");
    applyFitWidth();
    setZoomOpen(false);
  }, [applyFitWidth]);

  const handleFitPage = useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const availW = Math.min(container.clientWidth - 48, 780);
    const availH = Math.max(200, container.clientHeight - 32);
    const ratio = Math.min(availW / rect.width, availH / rect.height);
    fitWidthRef.current = false;
    setScale(scale * ratio);
    setFitMode("page");
    setZoomOpen(false);
  }, [canvasRef, scale, setScale, fitWidthRef]);

  const handleActualSize = useCallback(() => {
    fitWidthRef.current = false;
    setScale(1);
    setFitMode("custom");
    setZoomOpen(false);
  }, [setScale, fitWidthRef]);

  const handleZoomIn = useCallback(() => {
    fitWidthRef.current = false;
    zoomIn();
    setFitMode("custom");
  }, [zoomIn, fitWidthRef]);

  const handleZoomOut = useCallback(() => {
    fitWidthRef.current = false;
    zoomOut();
    setFitMode("custom");
  }, [zoomOut, fitWidthRef]);

  // ── Region capture ──
  const { overlayRef, captureSelection } = usePdfRegionSelect({
    canvasRef,
    disabled: rendering || loading,
    onCapture,
  });

  const indexer = useTextbookIndexer({
    textbookId: textbookId ?? "",
    title: textbookTitle,
    pdfDocument,
    enabled: !!textbookId && !!pdfDocument && !loading,
  });

  const [captureMode, setCaptureMode] = useState(false);
  const [captureBox, setCaptureBox] = useState({ left: 80, top: 80, width: 320, height: 220 });
  const [quote, setQuote] = useState<{ text: string; left: number; top: number } | null>(null);

  useEffect(() => {
    const updateQuote = () => {
      const selection = window.getSelection();
      const textLayer = textLayerRef.current;
      if (captureMode || !selection || selection.rangeCount === 0 || selection.isCollapsed || !textLayer) {
        setQuote(null);
        return;
      }
      const range = selection.getRangeAt(0);
      if (!textLayer.contains(range.commonAncestorContainer)) {
        setQuote(null);
        return;
      }
      const text = selection.toString().trim();
      if (!text) {
        setQuote(null);
        return;
      }
      const rect = range.getBoundingClientRect();
      const left = Math.max(80, Math.min(window.innerWidth - 80, rect.left + rect.width / 2));
      const below = rect.bottom + 8;
      const top = below > window.innerHeight - 48 ? Math.max(8, rect.top - 44) : below;
      setQuote((prev) =>
        prev && prev.text === text && prev.left === left && prev.top === top
          ? prev
          : { text, left, top },
      );
    };

    document.addEventListener("selectionchange", updateQuote);
    window.addEventListener("resize", updateQuote);
    return () => {
      document.removeEventListener("selectionchange", updateQuote);
      window.removeEventListener("resize", updateQuote);
    };
  }, [captureMode, textLayerRef]);

  // Entering capture mode, switching pages, or zooming rebuilds what is under
  // the pointer; drop any lingering text selection so it cannot go stale.
  useEffect(() => {
    window.getSelection()?.removeAllRanges();
    setQuote(null);
  }, [captureMode, pageNumber, scale]);

  const captureDragRef = useRef<{
    kind: "move" | "resize";
    startX: number;
    startY: number;
    startBox: { left: number; top: number; width: number; height: number };
  } | null>(null);

  const startCaptureMode = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas) return;
    window.getSelection()?.removeAllRanges();
    setQuote(null);
    const canvasRect = canvas.getBoundingClientRect();
    const containerRect = container?.getBoundingClientRect();
    const visibleLeft = containerRect ? Math.max(0, containerRect.left - canvasRect.left) : 0;
    const visibleTop = containerRect ? Math.max(0, containerRect.top - canvasRect.top) : 0;
    const visibleRight = containerRect
      ? Math.min(canvas.clientWidth, containerRect.right - canvasRect.left)
      : canvas.clientWidth;
    const visibleBottom = containerRect
      ? Math.min(canvas.clientHeight, containerRect.bottom - canvasRect.top)
      : canvas.clientHeight;
    const visibleWidth = Math.max(80, visibleRight - visibleLeft);
    const visibleHeight = Math.max(80, visibleBottom - visibleTop);
    const width = Math.max(80, Math.min(360, visibleWidth - 32, canvas.clientWidth));
    const height = Math.max(80, Math.min(240, visibleHeight - 32, canvas.clientHeight));
    setCaptureBox({
      left: Math.max(0, Math.min(visibleLeft + (visibleWidth - width) / 2, canvas.clientWidth - width)),
      top: Math.max(0, Math.min(visibleTop + (visibleHeight - height) / 2, canvas.clientHeight - height)),
      width,
      height,
    });
    setCaptureMode(true);
  }, [canvasRef]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (typing) return;
      if (e.key.toLowerCase() === "s" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        startCaptureMode();
      }
      if (e.key === "Escape" && captureMode) {
        setCaptureMode(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [startCaptureMode, captureMode]);

  const updateCaptureBox = useCallback(
    (nextBox: { left: number; top: number; width: number; height: number }) => {
      const canvas = canvasRef.current;
      const canvasWidth = canvas?.clientWidth ?? 0;
      const canvasHeight = canvas?.clientHeight ?? 0;
      const minSize = 40;
      setCaptureBox({
        left: Math.max(0, Math.min(nextBox.left, Math.max(0, canvasWidth - minSize))),
        top: Math.max(0, Math.min(nextBox.top, Math.max(0, canvasHeight - minSize))),
        width: Math.max(minSize, Math.min(nextBox.width, canvasWidth)),
        height: Math.max(minSize, Math.min(nextBox.height, canvasHeight)),
      });
    },
    [canvasRef],
  );

  const handleCapturePointerMove = useCallback(
    (e: React.PointerEvent) => {
      const drag = captureDragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (drag.kind === "move") {
        updateCaptureBox({ ...drag.startBox, left: drag.startBox.left + dx, top: drag.startBox.top + dy });
      } else {
        updateCaptureBox({ ...drag.startBox, width: drag.startBox.width + dx, height: drag.startBox.height + dy });
      }
    },
    [updateCaptureBox],
  );

  const finishCaptureDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    captureDragRef.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
  }, []);

  const onStartCaptureDrag = useCallback(
    (e: React.PointerEvent, kind: "move" | "resize") => {
      captureDragRef.current = { kind, startX: e.clientX, startY: e.clientY, startBox: captureBox };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [captureBox],
  );

  const submitPageInput = useCallback(() => {
    const value = parseInt(pageInput.trim(), 10);
    if (Number.isNaN(value) || value < 1 || value > numPages) {
      setPageError(`Page must be between 1 and ${numPages}.`);
      return;
    }
    goToPage(value);
    setPageInput("");
    setPageError(null);
  }, [pageInput, numPages, goToPage]);

  const bookmarkCount = useMemo(
    () => bookmarks.reduce((total, bm) => total + 1 + countBookmarks(bm.items), 0),
    [bookmarks],
  );

  const railContent =
    activePanel === "Notes" ? notesRail : activePanel === "Tutor" ? tutorRail : null;

  if (!pdfUrl) return null;

  return (
    <div className={`reader-root${dark ? " reader-dark" : ""}`}>
      <div className="reader-topbar">
        <div className="reader-left">
          <button type="button" className="icon-btn" onClick={onBack} title="Back to Desk">
            <ChevronLeft size={17} />
          </button>
          <span className="reader-crumb-desk" style={{ color: "var(--color-ink-muted)", fontSize: 13 }}>Desk</span>
          <span style={{ color: "var(--color-ink-muted)", fontSize: 12 }}>/</span>
          <span className="reader-title">{textbookTitle || "Untitled book"}</span>
          {projectName && (
            <span className="reader-project-pill">
              <FileText size={12} />
              {projectName}
            </span>
          )}
        </div>

        <div className="reader-center">
          <button type="button" className="icon-btn" disabled={pageNumber <= 1 || loading || rendering} onClick={() => goToPage(pageNumber - 1)} title="Previous page">
            <ChevronLeft size={16} />
          </button>
          <form
            className="page-controls"
            onSubmit={(e) => {
              e.preventDefault();
              submitPageInput();
            }}
            title={pageError ?? "Type a page number and press Enter"}
          >
            <input
              aria-label="Page number"
              inputMode="numeric"
              value={pageInput}
              placeholder={String(pageNumber)}
              onChange={(e) => {
                setPageInput(e.target.value);
                setPageError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setPageInput("");
                  setPageError(null);
                }
              }}
              style={{ borderColor: pageError ? "var(--color-red)" : "transparent" }}
            />
            <span className="total">/ {numPages || "—"}</span>
          </form>
          <button type="button" className="icon-btn" disabled={pageNumber >= numPages || loading || rendering} onClick={() => goToPage(pageNumber + 1)} title="Next page">
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="reader-right">
          <div style={{ position: "relative" }}>
            <button type="button" className={`reader-tool-btn${zoomOpen ? " active" : ""}`} style={zoomOpen ? { background: "var(--color-accent-soft)", color: "var(--color-accent)" } : undefined} onClick={() => setZoomOpen((v) => !v)}>
              {fitMode === "width" ? "Fit width" : fitMode === "page" ? "Fit page" : `${Math.round(scale * 100)}%`}
              <ChevronDown size={13} />
            </button>
            {zoomOpen && (
              <div className="zoom-menu" style={{ right: 0 }}>
                <button type="button" className={`zoom-option${fitMode === "width" ? " active" : ""}`} onClick={handleFitWidth}>
                  <span className="zoom-option-title">
                    Fit width
                    {fitMode === "width" && <Check size={14} style={{ color: "var(--color-accent)" }} />}
                  </span>
                  <span className="zoom-option-desc">Page fills the reading column. Deep pages scroll vertically.</span>
                </button>
                <button type="button" className={`zoom-option${fitMode === "page" ? " active" : ""}`} onClick={handleFitPage}>
                  <span className="zoom-option-title">
                    Fit page
                    {fitMode === "page" && <Check size={14} style={{ color: "var(--color-accent)" }} />}
                  </span>
                  <span className="zoom-option-desc">Whole page visible with extra margins. Math stays at PDF size.</span>
                </button>
                <button type="button" className={`zoom-option${fitMode === "custom" ? " active" : ""}`} onClick={handleActualSize}>
                  <span className="zoom-option-title">
                    100%
                    {fitMode === "custom" && zoomOpen && Math.abs(scale - 1) < 0.01 && <Check size={14} style={{ color: "var(--color-accent)" }} />}
                  </span>
                  <span className="zoom-option-desc">Actual PDF size. Use the zoom in / out controls for custom sizes.</span>
                </button>
                <div style={{ display: "flex", gap: 8, padding: "6px 10px", alignItems: "center" }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleZoomOut}>−</button>
                  <span className="field-caption" style={{ minWidth: 42, textAlign: "center" }}>{Math.round(scale * 100)}%</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleZoomIn}>+</button>
                  <span className="field-caption" style={{ marginLeft: "auto", fontSize: 11 }}>Zoom never changes PDF typography</span>
                </div>
              </div>
            )}
          </div>

          <button type="button" className="reader-tool-btn hide-sm" onClick={startCaptureMode} title="Capture a PDF screenshot (S)">
            <Camera size={15} />
            <span className="reader-tool-label">Screenshot</span>
            <span className="reader-kbd" style={{ border: "1px solid var(--color-border)", borderRadius: 4, padding: "1px 5px", fontSize: 10.5 }}>S</span>
          </button>

          <button type="button" className={`reader-tab${activePanel === "Contents" ? " active" : ""}`} onClick={() => onPanelChange(activePanel === "Contents" ? null : "Contents")}>
            <List size={15} />
            <span>Contents</span>
          </button>
          <button type="button" className={`reader-tab${activePanel === "Notes" ? " active" : ""}`} onClick={() => onPanelChange(activePanel === "Notes" ? null : "Notes")}>
            <FileText size={15} />
            <span>Notes</span>
          </button>
          <button type="button" className={`reader-tab${activePanel === "Tutor" ? " active" : ""}`} onClick={() => onPanelChange(activePanel === "Tutor" ? null : "Tutor")}>
            <MessageSquare size={15} />
            <span>Tutor</span>
          </button>
        </div>
      </div>

      {dark && (
        <div className="pdf-dark-badge">
          <strong><Eye size={15} style={{ color: "#8fc7b7" }} /> PDF dark treatment</strong>
          Page and ink colors invert for low light. Original PDF typography and layout are unchanged.
        </div>
      )}

      {/* Quote selection action */}
      {quote && !captureMode && onQuote && (
        <button
          type="button"
          className={styles.quoteButton}
          style={{ left: quote.left, top: quote.top }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onQuote(quote.text, pageNumber);
            window.getSelection()?.removeAllRanges();
            setQuote(null);
          }}
          title="Insert this passage into the chat input"
        >
          Quote to chat
        </button>
      )}

      <div className="reader-body">
        <div ref={containerRef} className="reader-viewer">
          {loading && (
            <div className="notes-empty" style={{ width: "100%" }}>
              <span className="field-caption">Loading PDF…</span>
            </div>
          )}
          {renderError && !loading && (
            <div className="notes-empty" style={{ width: "100%" }}>
              <span style={{ color: "var(--color-red)", fontSize: 13 }}>{renderError}</span>
            </div>
          )}
          {!loading && !renderError && (
            <div className="reader-page-wrap">
              <PdfPageCanvas canvasRef={canvasRef} />
              <div ref={textLayerRef} className={styles.textLayer} />
              <PdfRegionHighlight
                overlayRef={overlayRef}
                captureMode={captureMode}
                captureBox={captureBox}
                rendering={rendering}
                loading={loading}
                captureSelection={captureSelection}
                onCancelCaptureMode={() => setCaptureMode(false)}
                onStartCaptureDrag={onStartCaptureDrag}
                onCapturePointerMove={handleCapturePointerMove}
                onCapturePointerUp={finishCaptureDrag}
                onCapturePointerCancel={finishCaptureDrag}
              />
            </div>
          )}
          {captureMode && (
            <div className="capture-hint" style={{ position: "sticky", top: 0 }}>
              <Camera size={14} style={{ color: "var(--color-accent)" }} />
              Drag to capture a region · Esc to cancel
            </div>
          )}
        </div>

        {activePanel && (
          <aside className={`reader-rail${activePanel === "Notes" || activePanel === "Tutor" ? " wide" : ""}`}>
            {railContent ?? (
              <>
                <div className="rail-header">
                  <span className="rail-title">Contents</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {indexer.status === "indexing" && indexer.progress && (
                      <span className="field-caption" style={{ fontSize: 11 }}>
                        Indexing {indexer.progress.indexed}/{indexer.progress.total}
                      </span>
                    )}
                    {indexer.status === "complete" && (
                      <span className="field-caption" style={{ fontSize: 11, color: "var(--color-accent)" }}>Search ready</span>
                    )}
                    <button type="button" className="icon-btn" onClick={() => onPanelChange(null)} title="Close panel">
                      <X size={15} />
                    </button>
                  </div>
                </div>
                <div className="rail-body" style={{ padding: "10px 10px" }}>
                  {loadingBookmarks ? (
                    <span className="field-caption">Loading contents…</span>
                  ) : bookmarkCount === 0 ? (
                    <div className="notes-empty">
                      <span className="field-caption">This PDF has no embedded contents.</span>
                      <span className="field-caption">Use the page numbers to navigate.</span>
                    </div>
                  ) : (
                    <BookmarkList
                      bookmarks={bookmarks}
                      currentPage={pageNumber}
                      onNavigate={(targetPage) => goToPage(targetPage)}
                    />
                  )}
                </div>
              </>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

function countBookmarks(bookmarks: PdfBookmark[]): number {
  return bookmarks.reduce((total, bm) => total + 1 + countBookmarks(bm.items), 0);
}

function BookmarkList({
  bookmarks,
  currentPage,
  onNavigate,
  depth = 0,
}: {
  bookmarks: PdfBookmark[];
  currentPage: number;
  onNavigate: (pageNumber: number) => void;
  depth?: number;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {bookmarks.map((bm) => {
        const isCurrent = bm.pageNumber === currentPage;
        const canNavigate = bm.pageNumber !== null;
        return (
          <div key={bm.id} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <button
              type="button"
              onClick={() => {
                if (bm.pageNumber !== null) onNavigate(bm.pageNumber);
              }}
              disabled={!canNavigate}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                width: "100%",
                padding: `6px 8px 6px ${8 + depth * 14}px`,
                border: "none",
                borderRadius: 4,
                background: isCurrent ? "var(--color-accent-soft)" : "transparent",
                color: isCurrent ? "var(--color-accent)" : canNavigate ? "var(--color-ink)" : "var(--color-ink-muted)",
                cursor: canNavigate ? "pointer" : "default",
                fontFamily: "inherit",
                fontSize: 12.5,
                textAlign: "left",
              }}
            >
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: isCurrent ? 500 : 400 }}>
                {bm.title}
              </span>
              {bm.pageNumber !== null && (
                <span style={{ flexShrink: 0, color: "var(--color-ink-muted)", fontSize: 11 }}>{bm.pageNumber}</span>
              )}
            </button>
            {bm.items.length > 0 && (
              <BookmarkList bookmarks={bm.items} currentPage={currentPage} onNavigate={onNavigate} depth={depth + 1} />
            )}
          </div>
        );
      })}
    </div>
  );
}
