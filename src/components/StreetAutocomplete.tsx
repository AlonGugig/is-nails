"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useI18n } from "./I18nProvider";

export type StreetChoice = { street: string; city: string; postcode: string; state: string };

type Props = {
  country: string;
  value: string;
  onChange: (text: string) => void; // typing
  onSelect: (choice: StreetChoice) => void; // picked from the list
  label: string;
  error?: string;
  searchEnabled: boolean; // false in "my street isn't listed" mode
  onUnavailable?: () => void;
};

/** Street input with suggestions of real streets from the address search API (ARIA combobox). */
export function StreetAutocomplete({ country, value, onChange, onSelect, label, error, searchEnabled, onUnavailable }: Props) {
  const { t, locale } = useI18n();
  const id = useId();
  const listId = `${id}-list`;
  const [results, setResults] = useState<StreetChoice[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const skipNext = useRef(false); // don't search again right after picking a suggestion

  useEffect(() => {
    if (!searchEnabled || !country) return;
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    const q = value.trim();
    if (q.length < 2) {
      setResults([]);
      setSearched(false);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/address/search?q=${encodeURIComponent(q)}&country=${country}&lang=${locale}`, { signal: ctrl.signal });
        if (res.status === 503) onUnavailable?.();
        const json = (await res.json()) as { results?: StreetChoice[] };
        setResults(json.results ?? []);
        setActive(-1);
        setOpen(true);
        setSearched(true);
      } catch {
        /* aborted or offline */
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [value, country, locale, searchEnabled, onUnavailable]);

  const choose = (r: StreetChoice) => {
    skipNext.current = true;
    onSelect(r);
    setOpen(false);
    setResults([]);
  };

  const showList = searchEnabled && open && value.trim().length >= 2;

  return (
    <div className="relative">
      <label htmlFor={id} className="label">
        {label}
        <span className="text-sale"> *</span>
      </label>
      <input
        id={id}
        name="street"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!showList || results.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % results.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a <= 0 ? results.length - 1 : a - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            choose(results[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className="input"
        autoComplete="off"
        maxLength={150}
        required
        placeholder={searchEnabled ? t.checkout.streetPlaceholder : ""}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : undefined}
        {...(searchEnabled
          ? {
              role: "combobox",
              "aria-autocomplete": "list" as const,
              "aria-expanded": showList,
              "aria-controls": listId,
              "aria-activedescendant": active >= 0 ? `${listId}-${active}` : undefined,
            }
          : {})}
      />
      {searchEnabled && loading && <span className="absolute end-3 top-9 text-xs text-muted">{t.checkout.searching}</span>}
      {showList && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-auto rounded-lg border border-line bg-white py-1 shadow-lg">
          {results.map((r, i) => (
            <li
              key={`${r.street}|${r.city}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()} // keep focus so blur doesn't close the list first
              onClick={() => choose(r)}
              className={`cursor-pointer px-3 py-2 text-sm ${i === active ? "bg-sand" : "hover:bg-sand"}`}
            >
              <span className="font-medium">{r.street}</span>
              {(r.city || r.state) && <span className="text-muted"> · {[r.city, r.state].filter(Boolean).join(", ")}</span>}
            </li>
          ))}
          {searched && !loading && results.length === 0 && <li className="px-3 py-2 text-sm text-muted">{t.checkout.noStreets}</li>}
        </ul>
      )}
      {error && <p id={`${id}-err`} className="mt-1 text-xs text-sale">{error}</p>}
    </div>
  );
}
