import { Fragment } from "react";

/* A list as its writer typed it, line breaks kept, any http(s) address
 * made a link (people paste product links). Server or client. */
export function Wants({ text, empty }: { text: string; empty: string }) {
  if (!text.trim()) return <p className="santa-empty">{empty}</p>;
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <p className="santa-wants">
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer nofollow">
            {p.length > 48 ? `${p.slice(0, 45)}…` : p}
          </a>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        )
      )}
    </p>
  );
}
