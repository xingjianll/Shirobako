import type { ReactNode } from "react";
import type { Resource } from "../../domain";
import Tap from "../Tap/Tap";
import "../Storyboard/Storyboard.css";
import "./Resources.css";

export default function Resources({
  resources,
  nav,
}: {
  resources: Resource[];
  nav: ReactNode;
}) {
  return (
    <main className="sheet">
      <Tap />
      <table className="board">
        <colgroup>
          <col className="col-res-id" />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th>
              ID<span className="jp">識別子</span>
            </th>
            <th>
              PATH<span className="jp">パス</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {resources.map((resource) => (
            <tr key={resource.id}>
              <td className="res-id-cell">{resource.id}</td>
              <td className="res-path-cell">{resource.path}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <footer className="masthead">
        {nav}
        <p className="mast-total">{resources.length} resources</p>
      </footer>
    </main>
  );
}
