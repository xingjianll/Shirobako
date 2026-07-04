import type { ReactNode } from "react";
import type { Entity } from "../../domain";
import Tap from "../Tap/Tap";
import RichText from "../RichText/RichText";
import "../Storyboard/Storyboard.css";
import "./Ontology.css";

const KIND_LABELS: Record<Entity["kind"], string> = {
  location: "LOCATION",
  character: "CHARACTER",
  prop: "PROP",
};

export default function Ontology({
  entities,
  nav,
}: {
  entities: Entity[];
  nav: ReactNode;
}) {
  return (
    <main className="sheet">
      <Tap />
      <table className="board">
        <colgroup>
          <col className="col-kind" />
          <col className="col-name" />
          <col />
          <col className="col-res" />
        </colgroup>
        <thead>
          <tr>
            <th>
              KIND<span className="jp">種別</span>
            </th>
            <th>
              NAME<span className="jp">名前</span>
            </th>
            <th>
              DESCRIPTION<span className="jp">説明</span>
            </th>
            <th>
              RESOURCES<span className="jp">素材</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entities.map((entity) => (
            <tr key={entity.id}>
              <td className="kind-cell">{KIND_LABELS[entity.kind]}</td>
              <td className="name-cell">{entity.name}</td>
              <td>
                <RichText text={entity.description} />
              </td>
              <td className="res-cell">{entity.resources.join(" · ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <footer className="masthead">
        {nav}
        <p className="mast-total">{entities.length} entities</p>
      </footer>
    </main>
  );
}
