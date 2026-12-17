import { IntakeField } from "./intake-field";

import type { IntakeFieldProps } from "./intake-field";
export interface IntakeFieldsProps {
  fields: IntakeFieldProps["field"][];
  values: ReadonlyMap<string, string | boolean>;
  change?: (key: string, value: string | boolean) => void;
}
export function IntakeFields({ fields, values, change }: IntakeFieldsProps) {
  return (
    <div className="grid gap-4">
      {fields.map((field) => {
        return (
          <IntakeField
            key={field.key}
            field={field}
            raw={values.get(field.key)}
            change={change}
          />
        );
      })}
    </div>
  );
}
