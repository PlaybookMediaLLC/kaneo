import { CodeBlock } from "./code-block";

export interface PlatformStepListProps {
  steps: Array<{ label: string; code: string }>;
}

/** Numbered copyable code blocks for one embed platform. */
export function PlatformStepList({ steps }: PlatformStepListProps) {
  return (
    <>
      {steps.map((step) => (
        <div key={step.label} className="grid gap-2">
          <h3 className="text-sm font-medium">{step.label}</h3>
          <CodeBlock label={step.label} code={step.code} />
        </div>
      ))}
    </>
  );
}
