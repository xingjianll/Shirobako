import type { ReactNode } from "react";
import { ENTITY_TAG, type RichText as RichTextValue } from "../../domain";
import { useProject } from "../../project-context";
import "./RichText.css";

export default function RichText({ text }: { text: RichTextValue }) {
  const { project } = useProject();
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(ENTITY_TAG)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    const entity = project.ontology[match[1]];
    parts.push(
      <span key={key++} className="entity-ref">
        「{entity?.name ?? match[1]}」
      </span>,
    );
    last = index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
