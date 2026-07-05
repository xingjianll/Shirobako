import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Nav, { type Page } from "./component/Nav/Nav";
import Ontology from "./component/Ontology/Ontology";
import ProjectSelect from "./component/ProjectSelect/ProjectSelect";
import Resources from "./component/Resources/Resources";
import Storyboard from "./component/Storyboard/Storyboard";
import Tasks from "./component/Tasks/Tasks";
import type { Project } from "./domain";
import { ProjectContext, type ProjectHandle } from "./project-context";

type Opened = { name: string; dir: string; project: Project };

function App() {
  const [page, setPage] = useState<Page>("storyboard");
  const [opened, setOpened] = useState<Opened | null>(null);
  const [dirty, setDirty] = useState(false);

  if (!opened) {
    return (
      <ProjectSelect
        onOpen={async (name) => {
          setOpened(await invoke<Opened>("open_project", { name }));
        }}
      />
    );
  }

  const handle: ProjectHandle = {
    project: opened.project,
    dir: opened.dir,
    update: (mutate) => {
      setOpened((prev) => {
        if (!prev) return prev;
        const next = structuredClone(prev);
        mutate(next.project);
        return next;
      });
      setDirty(true);
    },
  };

  const save = async () => {
    await invoke("save_project", { project: opened.project });
    setDirty(false);
  };

  const nav = (
    <Nav page={page} onNavigate={setPage} dirty={dirty} onSave={save} />
  );

  const content =
    page === "storyboard" ? (
      <Storyboard nav={nav} />
    ) : page === "ontology" ? (
      <Ontology nav={nav} />
    ) : page === "resources" ? (
      <Resources nav={nav} />
    ) : (
      <Tasks nav={nav} />
    );

  return (
    <ProjectContext.Provider value={handle}>{content}</ProjectContext.Provider>
  );
}

export default App;
