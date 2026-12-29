import { ExternalLink } from "lucide-react";
import { TEXTBOOK_SOURCES } from "../lib/textbookSources";
import styles from "./FreeTextbookSources.module.css";

interface FreeTextbookSourcesProps {
  /** Compact link row for the legacy settings catalog modal. */
  compact?: boolean;
}

export function FreeTextbookSources({ compact = false }: FreeTextbookSourcesProps) {
  if (compact) {
    return (
      <div className={styles.compact}>
        <span className={styles.compactLabel}>More free textbook lists</span>
        <div className={styles.compactLinks}>
          {TEXTBOOK_SOURCES.map((source) => (
            <a
              key={source.id}
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.compactLink}
              title={source.description}
            >
              {source.name}
              <ExternalLink size={11} />
            </a>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section id="free-textbook-lists" className={`card ${styles.panel}`} aria-labelledby="free-textbook-lists-title">
      <div className={styles.header}>
        <h2 id="free-textbook-lists-title" className={styles.title}>
          More free textbook lists
        </h2>
        <p className={styles.intro}>
          External catalogues and curated lists we use to find open mathematics textbooks. Links open the source site.
        </p>
      </div>
      <ul className={styles.grid}>
        {TEXTBOOK_SOURCES.map((source) => (
          <li key={source.id}>
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.source}
            >
              <span className={styles.sourceName}>
                {source.name}
                <ExternalLink size={13} />
              </span>
              <span className={styles.sourceDescription}>{source.description}</span>
              <span className={styles.sourceHost}>{source.host}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
