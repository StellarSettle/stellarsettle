import { useEffect, useMemo, useState } from "react";
import { LoaderCircle, Search, X } from "lucide-react";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { searchShipments, type ShipmentSearchResult } from "../lib/api";

type Props = {
  onSelect: (shipmentId: string) => void;
  delay?: number;
  /** Optional list of tags to offer as filter chips. */
  availableTags?: string[];
  /** Optional controlled selection of active tag filters. */
  selectedTags?: string[];
  onSelectedTagsChange?: (tags: string[]) => void;
};

const MIN_QUERY_LENGTH = 2;

function shorten(address: string) {
  return address.length > 12 ? `${address.slice(0, 5)}...${address.slice(-5)}` : address;
}

export function ShipmentSearch({
  onSelect,
  delay = 300,
  availableTags,
  selectedTags,
  onSelectedTagsChange,
}: Props) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query.trim(), delay);
  const [results, setResults] = useState<ShipmentSearchResult[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [internalTags, setInternalTags] = useState<string[]>([]);

  const activeTags = selectedTags ?? internalTags;
  const setActiveTags = (next: string[]) => {
    if (selectedTags === undefined) setInternalTags(next);
    onSelectedTagsChange?.(next);
  };

  const toggleTag = (tag: string) => {
    setActiveTags(
      activeTags.includes(tag) ? activeTags.filter((t) => t !== tag) : [...activeTags, tag],
    );
  };

  // Merge caller-provided tags with any tags present on current results so chips
  // are always discoverable even when the parent does not supply a tag list.
  const tagOptions = useMemo(() => {
    const seen = new Set<string>(availableTags ?? []);
    for (const result of results) {
      for (const tag of result.tags ?? []) seen.add(tag);
    }
    for (const tag of activeTags) seen.add(tag);
    return Array.from(seen).sort((a, b) => a.localeCompare(b));
  }, [availableTags, results, activeTags]);

  useEffect(() => {
    if (debouncedQuery.length < MIN_QUERY_LENGTH) {
      setResults([]);
      setState("idle");
      return;
    }
    const controller = new AbortController();
    setState("loading");
    searchShipments(debouncedQuery, controller.signal, { tags: activeTags })
      .then((found) => {
        setResults(found);
        setState("done");
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        console.warn(cause);
        setResults([]);
        setState("error");
      });
    return () => controller.abort();
  }, [debouncedQuery, activeTags]);

  const visibleResults = useMemo(() => {
    if (activeTags.length === 0) return results;
    return results.filter((result) => {
      const tags = result.tags ?? [];
      return activeTags.every((tag) => tags.includes(tag));
    });
  }, [results, activeTags]);

  return (
    <div className="global-search">
      <label className="search-input-wrap">
        {state === "loading" ? <LoaderCircle className="spin" size={16} /> : <Search size={16} />}
        <input
          type="search"
          aria-label="Search shipments"
          placeholder="Search by ID, buyer or supplier"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {tagOptions.length > 0 && (
        <div className="tag-filter-chips" role="group" aria-label="Filter shipments by tag">
          {tagOptions.map((tag) => {
            const active = activeTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                className={`tag-chip${active ? " tag-chip-active" : ""}`}
                aria-pressed={active}
                onClick={() => toggleTag(tag)}
              >
                {tag}
                {active && <X size={12} aria-hidden="true" />}
              </button>
            );
          })}
          {activeTags.length > 0 && (
            <button
              type="button"
              className="tag-chip tag-chip-clear"
              onClick={() => setActiveTags([])}
            >
              Clear tags
            </button>
          )}
        </div>
      )}
      {state === "done" && visibleResults.length > 0 && (
        <ul className="search-results" role="listbox" aria-label="Shipment search results">
          {visibleResults.map((result) => (
            <li key={result.shipmentId} role="option" aria-selected="false">
              <button type="button" onClick={() => { onSelect(result.shipmentId); setQuery(""); }}>
                <strong>{result.shipmentId}</strong>
                <small>
                  {result.buyer ? `Buyer ${shorten(result.buyer)}` : "Buyer unknown"} · {result.supplier ? `Supplier ${shorten(result.supplier)}` : "Supplier unknown"}
                </small>
                {result.tags && result.tags.length > 0 && (
                  <span className="result-tags">
                    {result.tags.map((tag) => (
                      <span key={tag} className="tag-chip tag-chip-small">{tag}</span>
                    ))}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {state === "done" && visibleResults.length === 0 && (
        <div className="search-empty" role="status">
          {activeTags.length > 0
            ? `No shipments match “${debouncedQuery}” with tags ${activeTags.join(", ")}.`
            : `No shipments match “${debouncedQuery}”.`}
        </div>
      )}
      {state === "error" && <div className="search-empty search-error" role="alert">Search is unavailable. Check the backend connection.</div>}
    </div>
  );
}
