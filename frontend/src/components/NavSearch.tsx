import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { SearchIcon } from "./icons";

export interface NavSearchItem {
  to: string;
  label: string;
  group: string;
  icon: ReactNode;
}

const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** Top-bar "jump to page" search: type to filter the app's pages, arrow
 * keys to move, Enter to go. Ctrl/⌘+K focuses it from anywhere. A WAI-ARIA
 * combobox over a listbox. */
export default function NavSearch({ items }: { items: NavSearchItem[] }) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const found = q
      ? items.filter((i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q))
      : items;
    return found.slice(0, 8);
  }, [items, query]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  const go = (to: string) => {
    navigate(to);
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && open && matches[active]) {
      e.preventDefault();
      go(matches[active].to);
    } else if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  const showList = open && matches.length > 0;

  return (
    <div ref={rootRef} className="relative w-full max-w-[420px]">
      <SearchIconSlot />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        aria-autocomplete="list"
        aria-label="Search pages"
        placeholder="Search pages…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className={
          "h-10 w-full rounded-full border border-(--glass-border) bg-[var(--glass-bg)] pl-10 pr-16 text-sm text-text " +
          "placeholder:text-muted outline-none transition focus:border-accent focus:bg-[var(--glass-hover-bg)] " +
          "[&::-webkit-search-cancel-button]:hidden"
        }
      />
      <kbd className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded-md border border-border px-1.5 py-0.5 font-sans text-[0.6875rem] text-muted">
        {IS_MAC ? "⌘K" : "Ctrl K"}
      </kbd>
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Pages"
          className="absolute top-[calc(100%+8px)] left-0 z-50 border border-border bg-panel m-0 w-full list-none rounded-2xl p-1.5 shadow-[var(--shadow-lg)]"
        >
          {matches.map((m, i) => (
            <li
              key={m.to}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                go(m.to);
              }}
              className={[
                "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm",
                i === active ? "bg-[var(--glass-active)] text-text" : "text-text-secondary",
              ].join(" ")}
            >
              <span className="text-accent-text [&_svg]:block">{m.icon}</span>
              <span className="flex-1 font-medium">{m.label}</span>
              <span className="text-xs text-muted">{m.group}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SearchIconSlot() {
  return (
    <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted [&_svg]:block">
      <SearchIcon size={16} />
    </span>
  );
}
