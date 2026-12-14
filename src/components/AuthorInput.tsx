import { useMemo, useState } from 'react';
import type { AuthorRecord } from '../types/book';
import { normalizeText } from '../utils/normalize';

interface AuthorInputProps {
  value: string[];
  onChange: (authors: string[]) => void;
  existingAuthors: AuthorRecord[];
  draft: string;
  onDraftChange: (draft: string) => void;
}

export function AuthorInput({
  value,
  onChange,
  existingAuthors,
  draft,
  onDraftChange,
}: AuthorInputProps) {
  const [focused, setFocused] = useState(false);

  const selectedNormalized = useMemo(
    () => new Set(value.map((name) => normalizeText(name))),
    [value],
  );

  const suggestions = useMemo(() => {
    const q = normalizeText(draft);
    if (!q) return [];
    return existingAuthors
      .filter(
        (author) =>
          author.nameNormalized.includes(q) && !selectedNormalized.has(author.nameNormalized),
      )
      .slice(0, 6);
  }, [draft, existingAuthors, selectedNormalized]);

  function addAuthor(rawName: string) {
    const cleaned = rawName.replace(/\s+/g, ' ').trim();
    if (!cleaned) return;
    const norm = normalizeText(cleaned);
    if (!selectedNormalized.has(norm)) {
      onChange([...value, cleaned]);
    }
    onDraftChange('');
  }

  function removeAuthor(index: number) {
    onChange(value.filter((_, idx) => idx !== index));
  }

  return (
    <div className="author-input">
      {value.length > 0 && (
        <div className="chip-list" aria-label="Kiválasztott szerzők">
          {value.map((author, idx) => (
            <span key={`${author}-${idx}`} className="chip chip-author">
              {author}
              <button
                type="button"
                className="chip-remove"
                aria-label={`${author} eltávolítása`}
                onClick={() => removeAuthor(idx)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="input-row">
        <input
          id="author-draft-input"
          type="text"
          className="text-input"
          placeholder="Szerző neve (pl. Szabó Magda)"
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addAuthor(draft);
            }
          }}
        />
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => addAuthor(draft)}
          disabled={!draft.trim()}
        >
          Hozzáad
        </button>
      </div>

      {focused && suggestions.length > 0 && (
        <ul className="autocomplete-list" role="listbox" aria-label="Meglévő szerzők">
          {suggestions.map((author) => (
            <li key={author.id}>
              <button
                type="button"
                className="autocomplete-item"
                onMouseDown={(e) => {
                  e.preventDefault();
                  addAuthor(author.name);
                }}
              >
                {author.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
