import { useCallback, useEffect, useState } from "react";
import { api, type OpenedProject } from "./api";
import Nav, { type Page } from "./component/Nav/Nav";
import Ontology from "./component/Ontology/Ontology";
import ProjectSelect from "./component/ProjectSelect/ProjectSelect";
import Resources from "./component/Resources/Resources";
import Storyboard from "./component/Storyboard/Storyboard";
import Tasks from "./component/Tasks/Tasks";

const isEditingTarget = (target: EventTarget | null) => {
  const element = target as HTMLElement | null;
  return (
    element !== null &&
    (element.tagName === "INPUT" ||
      element.tagName === "TEXTAREA" ||
      element.isContentEditable)
  );
};

function App() {
  const [page, setPage] = useState<Page>("storyboard");
  const [opened, setOpened] = useState<OpenedProject | null>(null);
  const [version, setVersion] = useState(0);

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const undo = useCallback(async () => {
    if (await api.undo()) bump();
  }, [bump]);

  const redo = useCallback(async () => {
    if (await api.redo()) bump();
  }, [bump]);

  useEffect(() => {
    if (!opened) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      if (isEditingTarget(e.target)) return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [opened, undo, redo]);

  if (!opened) {
    return (
      <ProjectSelect
        onOpen={async (name) => {
          setOpened(await api.openProject(name));
        }}
      />
    );
  }

  const nav = (
    <Nav page={page} onNavigate={setPage} onUndo={undo} onRedo={redo} />
  );

  switch (page) {
    case "storyboard":
      return <Storyboard dir={opened.dir} version={version} nav={nav} />;
    case "ontology":
      return <Ontology dir={opened.dir} version={version} nav={nav} />;
    case "resources":
      return <Resources dir={opened.dir} version={version} nav={nav} />;
    case "tasks":
      return <Tasks version={version} nav={nav} />;
  }
}

export default App;
