import "./Nav.css";

export type Page = "storyboard" | "ontology" | "resources";

const PAGES: [Page, string][] = [
  ["storyboard", "絵コンテ STORYBOARD"],
  ["ontology", "オントロジー ONTOLOGY"],
  ["resources", "素材 RESOURCES"],
];

export default function Nav({
  page,
  onNavigate,
}: {
  page: Page;
  onNavigate: (page: Page) => void;
}) {
  return (
    <nav className="page-nav">
      {PAGES.map(([id, label]) => (
        <button
          key={id}
          className={id === page ? "page-link page-link-active" : "page-link"}
          onClick={() => onNavigate(id)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}
