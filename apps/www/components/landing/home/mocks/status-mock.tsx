import { MockFrame } from "../mock-frame";
import { statusComponents } from "./data";

export function StatusMock() {
  return (
    <MockFrame title="status.yourcompany.com">
      <div className="p-6">
        <p className="rounded-lg bg-muted px-4 py-3 text-sm font-medium">
          All systems operational
        </p>
        <ul className="mt-4 divide-y rounded-lg border">
          {statusComponents.map((component) => (
            <li
              key={component.name}
              className="flex items-center justify-between px-4 py-3 text-sm"
            >
              {component.name}
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${component.state === "Maintenance" ? "bg-indigo-400" : "bg-emerald-600"}`}
                />
                {component.state}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          Scheduled · Database upgrade, Sun 02:00 UTC
        </p>
      </div>
    </MockFrame>
  );
}
