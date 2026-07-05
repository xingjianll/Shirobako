import type { ReactNode } from "react";
import { useProject } from "../../project-context";
import ResourceCard from "../ResourceCard/ResourceCard";
import Tap from "../Tap/Tap";
import "../Storyboard/Storyboard.css";
import "./Resources.css";

export default function Resources({ nav }: { nav: ReactNode }) {
  const { project } = useProject();
  const resources = Object.values(project.resources);
  return (
    <main className="sheet">
      <Tap />
      <h2 className="section-head">ASSETS</h2>
      <div className="resource-grid">
        {resources.map((resource) => (
          <ResourceCard key={resource.id} resource={resource} />
        ))}
      </div>
      <footer className="masthead">
        {nav}
        <p className="mast-total">{resources.length} resources</p>
      </footer>
    </main>
  );
}
