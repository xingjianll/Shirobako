import type { ReactNode } from "react";
import {
  ENTITY_TAG,
  type Entity,
  type EntityId,
  type RichText as RichTextValue,
} from "../../domain";
import "./RichText.css";

export type Ontology = Record<EntityId, Entity>;

export default function RichText({
  text,
  ontology,
}: {
  text: RichTextValue;
  ontology: Ontology;
}) {
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(ENTITY_TAG)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    const entity = ontology[match[1]];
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
