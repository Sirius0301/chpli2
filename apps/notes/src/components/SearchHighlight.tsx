import { highlightParts } from '../search';

interface SearchHighlightProps {
  text: string;
  query?: string;
}

/** React-safe highlight: text is split into strings/elements, never HTML. */
export default function SearchHighlight({ text, query = '' }: SearchHighlightProps) {
  return (
    <>
      {highlightParts(text, query).map((part, index) =>
        part.match ? (
          <mark key={`${part.text}-${index}`} className="notes-search-mark">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  );
}
