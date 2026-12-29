import type { ReactNode } from "react";

export function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString();
}

export function fmtContextMax(n: number): string {
  if (n >= 1_000_000) return `${Math.round(n / 1_000_000)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

export function fmtCost(n: number): string {
  if (n === 0) return "$0.00";
  if (n < 0.0001) return `$${n.toFixed(6)}`;
  if (n < 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(4)}`;
}

export function fmtRate(perToken: number): string {
  const perM = perToken * 1_000_000;
  return `$${perM.toFixed(2)}/M`;
}

export function PanelSection({ children }: { children: ReactNode }) {
  return (
    <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--color-border)" }}>
      {children}
    </div>
  );
}

export function SectionHeader({ left, right }: { left: string; right?: ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 2 }}>
      <span
        style={{
          fontSize: 10,
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.07em",
          color: "var(--color-text-tertiary)",
        }}
      >
        {left}
      </span>
      {right && (
        <span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>{right}</span>
      )}
    </div>
  );
}

export function TokenRow({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ width: 8, height: 8, borderRadius: 2, background: color, display: "inline-block", flexShrink: 0 }} />
        <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{label}</span>
      </div>
      <span style={{ fontSize: 12, color: "var(--color-text-primary)", fontWeight: 500 }}>
        {value.toLocaleString()}
      </span>
    </div>
  );
}

export function StackedBar({
  segments,
  total,
}: {
  segments: { value: number; color: string }[];
  total: number;
}) {
  return (
    <div style={{ display: "flex", height: 4, borderRadius: 2, overflow: "hidden", marginTop: 8, gap: 1 }}>
      {segments.filter((s) => s.value > 0).map((s, i) => (
        <div
          key={i}
          style={{
            flex: s.value / total,
            background: s.color,
            borderRadius: 2,
          }}
        />
      ))}
    </div>
  );
}

export function MetaChip({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1 }}>
      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--color-text-primary)" }}>{value}</span>
      <span style={{ fontSize: 10, color: "var(--color-text-tertiary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</span>
    </div>
  );
}
