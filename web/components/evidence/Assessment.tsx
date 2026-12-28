import type { Assessment as Value } from "@/domain/evidence/schema";
import type { Messages } from "@/lib/i18n";

/** Each label has its own shape, so it never depends on colour alone. */
const shapes: Record<Value, React.ReactNode> = {
  "well-supported": <circle cx="8" cy="8" r="6" fill="currentColor" />,
  "attested-in-text": <path d="M3 2h10v12H3zM5.5 5.5h5M5.5 8h5M5.5 10.5h3" />,
  contested: <path d="M8 2v12M2 5l4 3-4 3zM14 5l-4 3 4 3z" />,
  uncertain: <circle cx="8" cy="8" r="6" strokeDasharray="2.5 2.2" />,
  hypothesis: <path d="M8 2l6 11.5H2z" />,
  interpretation: <path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8zM8 6.5v3" />,
};

export function AssessmentIcon({ value }: { value: Value }) {
  return <svg className="assessment-icon" viewBox="0 0 16 16" aria-hidden="true">{shapes[value]}</svg>;
}

export function Assessment({ value, t }: { value: Value; t: Messages }) {
  return (
    <span className="assessment" data-value={value}>
      <AssessmentIcon value={value} />
      {t.assessment[value]}
    </span>
  );
}
