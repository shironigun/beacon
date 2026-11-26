// A tag/chip input. Typing a value and pressing Enter or "," turns it into a chip; each chip
// has an ✕ to remove it. Backspace on an empty field removes the last chip, and whatever is
// still typed is committed on blur so a half-entered tag isn't silently lost. Values are
// trimmed and de-duplicated (case-insensitive).
//
// Optional `suggestions` (e.g. the distinct tags found on the ADO board) drive an autocomplete
// dropdown so the user can pick real tags instead of typing them blind.

import { useState } from "react";
import CloseIcon from "@mui/icons-material/Close";

export function ChipInput(props: {
  values: string[];
  onChange: (values: string[]) => void;
  label?: string;
  placeholder?: string;
  suggestions?: string[];
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);

  const commit = (raw: string) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const next = [...props.values];
    for (const p of parts) {
      if (!next.some((v) => v.toLowerCase() === p.toLowerCase())) next.push(p);
    }
    props.onChange(next);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commit(text);
      setText("");
    } else if (e.key === "Backspace" && text === "" && props.values.length) {
      props.onChange(props.values.slice(0, -1));
    }
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    if (v.includes(",")) {
      commit(v);
      setText("");
    } else {
      setText(v);
    }
  };

  const remove = (i: number) => props.onChange(props.values.filter((_, idx) => idx !== i));

  const q = text.trim().toLowerCase();
  const matches = (props.suggestions ?? [])
    .filter((s) => !props.values.some((v) => v.toLowerCase() === s.toLowerCase()))
    .filter((s) => (q ? s.toLowerCase().includes(q) : true))
    .slice(0, 10);

  return (
    <div>
      {props.label && <span className="text-xs font-medium text-[var(--muted)] block mb-1">{props.label}</span>}
      <div className="relative">
        <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] focus-within:border-[var(--primary)] min-h-[34px]">
          {props.values.map((v, i) => (
            <span
              key={`${v}-${i}`}
              className="inline-flex items-center gap-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[var(--fg)] text-xs pl-2 pr-1 py-0.5"
            >
              {v}
              <button
                type="button"
                onClick={() => remove(i)}
                className="flex items-center text-[var(--muted)] hover:text-[var(--open)]"
                title={`Remove ${v}`}
              >
                <CloseIcon sx={{ fontSize: 14 }} />
              </button>
            </span>
          ))}
          <input
            className="flex-1 min-w-[6rem] bg-transparent outline-none text-sm text-[var(--fg)] py-0.5"
            placeholder={props.values.length ? "" : props.placeholder}
            value={text}
            onChange={onChange}
            onKeyDown={onKeyDown}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              // Delay so a suggestion click registers before the dropdown closes.
              setTimeout(() => setOpen(false), 120);
              if (text.trim()) {
                commit(text);
                setText("");
              }
            }}
          />
        </div>

        {open && matches.length > 0 && (
          <div className="absolute left-0 top-full mt-1 z-30 w-full max-h-56 overflow-auto card p-1 shadow-lg">
            {q === "" && <div className="px-2 py-1 text-[11px] text-[var(--muted)]">Tags found on the board</div>}
            {matches.map((s) => (
              <button
                key={s}
                type="button"
                // mousedown (not click) so the input doesn't blur-commit before we add.
                onMouseDown={(e) => {
                  e.preventDefault();
                  commit(s);
                  setText("");
                }}
                className="w-full text-left px-2 py-1.5 text-sm rounded text-[var(--fg)] hover:bg-[var(--surface-2)]"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
