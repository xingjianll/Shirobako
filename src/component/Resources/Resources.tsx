import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api } from "../../api";
import type { ResourceMap } from "../../preview";
import ResourceCard from "../ResourceCard/ResourceCard";
import Tap from "../Tap/Tap";
import "../Storyboard/Storyboard.css";
import "./Resources.css";

export default function Resources({
  dir,
  version,
  nav,
}: {
  dir: string;
  version: number;
  nav: ReactNode;
}) {
  const [resources, setResources] = useState<ResourceMap>({});

  const load = useCallback(async () => {
    setResources(await api.getResources());
  }, []);

  useEffect(() => {
    load();
  }, [load, version]);

  const list = Object.values(resources);
  return (
    <main className="sheet">
      <Tap />
      <h2 className="section-head">ASSETS</h2>
      <div className="resource-grid">
        {list.map((resource) => (
          <ResourceCard
            key={resource.id}
            resource={resource}
            dir={dir}
            resources={resources}
            onChanged={load}
          />
        ))}
      </div>
      <footer className="masthead">
        {nav}
        <p className="mast-total">{list.length} resources</p>
      </footer>
    </main>
  );
}
