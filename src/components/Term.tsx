import type { ReactNode } from "react";
import { GLOSSARY, type GlossaryId } from "../data/glossary";

export function Term({ id, children, keys = true }: { id: GlossaryId; children: ReactNode; keys?: boolean }) {
  const item = GLOSSARY[id];
  return (
    <span className="term">
      {children}
      <span className="term-mark" aria-hidden={keys ? undefined : true} tabIndex={keys ? 0 : undefined}>
        {keys ? <span className="sr-only">{item.title}. </span> : null}?
        <span className="term-pop" role="tooltip">
          <span className="font-extrabold">{item.title}. </span>
          {item.body}
        </span>
      </span>
    </span>
  );
}
