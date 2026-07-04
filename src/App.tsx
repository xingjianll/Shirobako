import { useState } from "react";
import Nav, { type Page } from "./component/Nav/Nav";
import Ontology from "./component/Ontology/Ontology";
import Resources from "./component/Resources/Resources";
import Storyboard from "./component/Storyboard/Storyboard";
import { sampleEntities } from "./sample-ontology";
import { sampleResources } from "./sample-resources";
import { sampleScenes } from "./sample-storyboard";

function App() {
  const [page, setPage] = useState<Page>("storyboard");
  const nav = <Nav page={page} onNavigate={setPage} />;
  switch (page) {
    case "storyboard":
      return <Storyboard scenes={sampleScenes} nav={nav} />;
    case "ontology":
      return <Ontology entities={sampleEntities} nav={nav} />;
    case "resources":
      return <Resources resources={sampleResources} nav={nav} />;
  }
}

export default App;
