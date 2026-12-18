import { useForm } from "react-hook-form";
import { describe, expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { BackupScheduleFields } from "./backup-schedule-fields";
import type { BackupScheduleInput } from "./backup-schedule-form";

function Harness({ locked = false }: { locked?: boolean }) {
  const form = useForm<BackupScheduleInput>({
    defaultValues: {
      cadence: "weekly",
      endpoint: "https://s3.us-east-1.amazonaws.com",
      bucket: "acme-backups",
      prefix: "backups/",
      region: "auto",
      accessKeyId: "AKIA123456",
      secretAccessKey: "super-secret-key",
    },
  });
  return <BackupScheduleFields form={form} locked={locked} />;
}

describe("BackupScheduleFields", () => {
  it("renders destination and credential inputs and disables them when locked", () => {
    const view = renderComponent(<Harness locked />);
    expect(view.getByDisplayValue("acme-backups")).toBeDisabled();
    expect(view.getByDisplayValue("AKIA123456")).toBeDisabled();
  });
});
