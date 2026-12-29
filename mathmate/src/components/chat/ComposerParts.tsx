import { cx } from "../../lib/clsx";
import MathComposer from "../MathComposer";
import styles from "../ChatInput.module.css";
import type {
  ChatComposerAboveProps,
  ChatComposerControlsProps,
} from "../../ui/contracts";

export function AttachImageControl({
  recentImagesOpen,
  onToggleRecentImages,
}: ChatComposerControlsProps) {
  return (
    <button
      onClick={onToggleRecentImages}
      title="Attach image"
      className={cx(styles.toolBtn, recentImagesOpen && styles.toolBtnActive)}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M2 12.5l3.5-4 2.5 3 2-2.5 4 5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="2" y="2" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="5.5" cy="5.5" r="1" fill="currentColor" />
      </svg>
    </button>
  );
}

export function LatexControl({ onOpenLatex }: ChatComposerControlsProps) {
  return (
    <button
      onClick={onOpenLatex}
      title="Insert LaTeX (⌘\\)"
      className={styles.toolBtn}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <text x="1" y="13" style={{ font: "bold 12px Georgia, serif", fill: "currentColor" }}>∑</text>
      </svg>
    </button>
  );
}

export function ComposerDisclaimer() {
  return <>MathMate can make mistakes. Verify important results.</>;
}

export function ComposerMathPreview({ latexPreview }: ChatComposerAboveProps) {
  return <MathComposer latex={latexPreview} visible={latexPreview.length > 0} />;
}
