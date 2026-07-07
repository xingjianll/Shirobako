import { useRef, type ReactNode } from "react";

const LINE_LABEL =
  /^(\s*)(Style:|Define\b|location:|Action:|Camera:|Dialogue:|Sound:|Beat \d+ \([^)]*\):)(.*)$/;
const HEADING = /^(Scene \d+.*|\s*Cut \d+.*)$/;
const TOKEN =
  /(@Image \d+|"[^"]*"|\[\d+(?:\.\d+)?s - \d+(?:\.\d+)?s\]|\(\d+(?:\.\d+)?s\))/g;

const tokens = (text: string, keyBase: string): ReactNode[] =>
  text.split(TOKEN).map((part, i) => {
    const key = `${keyBase}-${i}`;
    if (/^@Image \d+$/.test(part)) {
      return (
        <span key={key} className="tok-ref">
          {part}
        </span>
      );
    }
    if (/^"[^"]*"$/.test(part)) {
      return (
        <span key={key} className="tok-str">
          {part}
        </span>
      );
    }
    if (/^(\[\d+(?:\.\d+)?s - \d+(?:\.\d+)?s\]|\(\d+(?:\.\d+)?s\))$/.test(part)) {
      return (
        <span key={key} className="tok-num">
          {part}
        </span>
      );
    }
    return part;
  });

const highlightLine = (line: string, index: number): ReactNode => {
  if (HEADING.test(line)) {
    return (
      <span key={index} className="tok-heading">
        {tokens(line, `h${index}`)}
      </span>
    );
  }
  const label = line.match(LINE_LABEL);
  if (label) {
    return (
      <span key={index}>
        {label[1]}
        <span className="tok-label">{label[2]}</span>
        {tokens(label[3], `l${index}`)}
      </span>
    );
  }
  return <span key={index}>{tokens(line, `p${index}`)}</span>;
};

const highlight = (value: string): ReactNode[] =>
  value.split("\n").flatMap((line, index) => [
    highlightLine(line, index),
    "\n",
  ]);

export default function PromptEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const preRef = useRef<HTMLPreElement>(null);
  return (
    <div className="prompt-editor">
      <pre ref={preRef} className="prompt-highlight" aria-hidden>
        {highlight(value)}
      </pre>
      <textarea
        className="prompt-input"
        value={value}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => {
          const pre = preRef.current;
          if (pre) {
            pre.scrollTop = e.currentTarget.scrollTop;
            pre.scrollLeft = e.currentTarget.scrollLeft;
          }
        }}
      />
    </div>
  );
}
