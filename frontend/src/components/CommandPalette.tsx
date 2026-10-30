import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { NAV_ITEMS } from "../lib/routes";
import { Icon, type IconName } from "./Icon";

type Command = { id: string; label: string; hint: string; icon: IconName; run: () => void };

/** Retire accents et casse pour une recherche tolérante (« reglages » trouve « Réglages »). */
function fold(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/**
 * Palette de commandes (Ctrl/⌘ + K) : aller à une page ou chercher un terme dans la bibliothèque.
 * Navigation clavier complète : flèches, Entrée, Échap ; le focus revient au déclencheur à la fermeture.
 */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement as HTMLElement | null;
    setQuery("");
    setActive(0);
    inputRef.current?.focus();
    return () => restoreRef.current?.focus?.();
  }, [open]);

  const commands = useMemo<Command[]>(() => {
    const q = fold(query.trim());
    const pages = NAV_ITEMS.filter((item) => !q || fold(`${item.label} ${item.keywords ?? ""}`).includes(q)).map(
      (item): Command => ({
        id: item.to,
        label: item.label,
        hint: "Page",
        icon: item.icon,
        run: () => navigate(item.to),
      })
    );
    if (!query.trim()) return pages;
    const term = query.trim();
    return [
      ...pages,
      {
        id: "search-library",
        label: `Chercher « ${term} » dans la bibliothèque`,
        hint: "Glossaire",
        icon: "search",
        run: () => navigate(`/bibliotheque?q=${encodeURIComponent(term)}`),
      },
    ];
  }, [navigate, query]);

  useEffect(() => setActive(0), [query]);

  if (!open) return null;

  function choose(command: Command | undefined) {
    if (!command) return;
    onClose();
    command.run();
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (i + 1) % Math.max(commands.length, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i - 1 + commands.length) % Math.max(commands.length, 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(commands[active]);
    } else if (event.key === "Tab") {
      // Un seul champ dans la boîte : le focus y reste.
      event.preventDefault();
    }
  }

  return (
    <div className="palette-layer" onKeyDown={onKey}>
      <button type="button" className="palette-scrim" aria-label="Fermer la recherche" tabIndex={-1} onClick={onClose} />
      <div className="palette" role="dialog" aria-modal="true" aria-label="Recherche rapide">
        <div className="palette-input">
          <Icon name="search" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={commands[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
            placeholder="Aller à une page ou chercher un terme…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd>Échap</kbd>
        </div>
        <ul id={listId} className="palette-list" role="listbox" aria-label="Résultats">
          {commands.map((command, i) => (
            <li
              key={command.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`palette-item${i === active ? " is-active" : ""}`}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(command)}
            >
              <span className="palette-item-icon" aria-hidden="true">
                <Icon name={command.icon} className="icon icon-sm" />
              </span>
              <span className="palette-item-label">{command.label}</span>
              <span className="palette-item-hint">{command.hint}</span>
            </li>
          ))}
          {!commands.length && <li className="palette-empty">Aucun résultat.</li>}
        </ul>
        <p className="palette-foot">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> naviguer
          </span>
          <span>
            <kbd>Entrée</kbd> ouvrir
          </span>
        </p>
      </div>
    </div>
  );
}
