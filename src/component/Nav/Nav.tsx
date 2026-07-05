import "./Nav.css";

export type Page = "storyboard" | "ontology" | "resources" | "tasks";

const PAGES: [Page, string][] = [
  ["storyboard", "STORYBOARD"],
  ["ontology", "ONTOLOGY"],
  ["resources", "RESOURCES"],
  ["tasks", "TASKS"],
];

export default function Nav({
  page,
  onNavigate,
  dirty,
  onSave,
}: {
  page: Page;
  onNavigate: (page: Page) => void;
  dirty: boolean;
  onSave: () => void;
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
      <button className="save-btn" disabled={!dirty} onClick={onSave}>
        SAVE
      </button>
    </nav>
  );
}
