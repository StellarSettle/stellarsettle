import { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";

type Props = {
  value: string;
  label?: string;
  /** Optional callback invoked after a successful copy; used by tests and callers that want to react to copies. */
  onCopied?: (value: string) => void;
};

const TOOLTIP_MS = 2000;

/**
 * Clipboard copy button for long shareable identifiers (#357).
 * Uses the async Clipboard API and falls back to a hidden textarea when the
 * browser blocks clipboard access (insecure context, permission denied, ...).
 */
export function CopyButton({ value, label = "Copy to clipboard", onCopied }: Props) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  async function copy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        legacyCopy(value);
      }
      onCopied?.(value);
      setCopied(true);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), TOOLTIP_MS);
    } catch {
      // Clipboard unavailable: keep the UI quiet rather than failing the click.
      setCopied(false);
    }
  }

  return (
    <span className="copy-button-wrap">
      <button type="button" className="icon-button copy-button" aria-label={label} title={label} onClick={copy}>
        <Copy size={14} aria-hidden="true" />
      </button>
      {copied && <span className="copy-tooltip" role="tooltip">Copied!</span>}
    </span>
  );
}

/** Legacy fallback for browsers that block navigator.clipboard. */
function legacyCopy(value: string) {
  const area = document.createElement("textarea");
  area.value = value;
  area.setAttribute("readonly", "true");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try {
    document.execCommand("copy");
  } finally {
    document.body.removeChild(area);
  }
}
