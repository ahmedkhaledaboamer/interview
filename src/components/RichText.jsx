/** Renders `inline code` inside a sentence as <code>, kept left-to-right inside Arabic text. */
export function Inline({ text }) {
  const parts = String(text).split(/`([^`]+)`/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <code key={i} dir="ltr" className="rounded-md bg-card-2 px-1.5 py-0.5 font-mono text-[0.88em] text-accent-text">
        {part}
      </code>
    ) : (
      // **bold** outside code spans
      part.split(/\*\*([^*]+)\*\*/g).map((bit, j) =>
        j % 2 === 1 ? (
          <strong key={`${i}-${j}`} className="font-bold text-fg">
            {bit}
          </strong>
        ) : (
          bit
        ),
      )
    ),
  );
}

/**
 * Renders a list of paragraphs. Lines starting with "- " are grouped into bullet lists.
 */
export default function RichText({ blocks, className = '' }) {
  const groups = [];
  for (const line of blocks ?? []) {
    const bullet = /^[-•]\s+/.test(line);
    const last = groups[groups.length - 1];
    if (bullet) {
      const item = line.replace(/^[-•]\s+/, '');
      if (last?.type === 'list') last.items.push(item);
      else groups.push({ type: 'list', items: [item] });
    } else {
      groups.push({ type: 'p', text: line });
    }
  }

  return (
    <div className={`grid gap-3 ${className}`}>
      {groups.map((g, i) =>
        g.type === 'list' ? (
          <ul key={i} className="grid gap-2">
            {g.items.map((item, j) => (
              <li key={j} className="flex gap-3">
                <span aria-hidden="true" className="mt-[0.7em] h-1.5 w-3 shrink-0 rounded-full bg-accent" />
                <span>
                  <Inline text={item} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            <Inline text={g.text} />
          </p>
        ),
      )}
    </div>
  );
}
