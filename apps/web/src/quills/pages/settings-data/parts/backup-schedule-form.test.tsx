import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import {
  BackupScheduleForm,
  type BackupScheduleInput,
} from "./backup-schedule-form";

const baseValues: Partial<BackupScheduleInput> = {
  cadence: "weekly",
  bucket: "acme-backups",
  prefix: "backups/",
  region: "auto",
  accessKeyId: "AKIA123456",
  secretAccessKey: "super-secret-key",
};

describe("BackupScheduleForm", () => {
  describeFormContract<BackupScheduleInput>({
    render: (onSubmit) =>
      renderComponent(
        <BackupScheduleForm
          disabled={false}
          saving={false}
          hasActiveSchedule={false}
          initialValues={baseValues}
          onSave={onSubmit}
          onDelete={vi.fn()}
        />,
      ),
    fieldName: "S3 or R2 destination endpoint",
    issuePath: "endpoint",
    submitName: "Save schedule",
    validValue: "https://s3.us-east-1.amazonaws.com",
    expectedValues: {
      cadence: "weekly",
      endpoint: "https://s3.us-east-1.amazonaws.com",
      bucket: "acme-backups",
      prefix: "backups/",
      region: "auto",
      accessKeyId: "AKIA123456",
      secretAccessKey: "super-secret-key",
    },
    invalidValue: "",
  });

  it("shows validation alerts for missing bucket and short credentials", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const view = renderComponent(
      <BackupScheduleForm
        disabled={false}
        saving={false}
        hasActiveSchedule={false}
        initialValues={{
          endpoint: "https://s3.us-east-1.amazonaws.com",
          bucket: "",
          accessKeyId: "ab",
          secretAccessKey: "short",
        }}
        onSave={onSave}
        onDelete={vi.fn()}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: "Save schedule" }));
    await waitFor(() =>
      expect(view.getAllByRole("alert").length).toBeGreaterThanOrEqual(3),
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it("disables submission when disabled or saving", () => {
    const view = renderComponent(
      <BackupScheduleForm
        disabled
        saving={false}
        hasActiveSchedule={false}
        initialValues={baseValues}
        onSave={vi.fn().mockResolvedValue(undefined)}
        onDelete={vi.fn()}
      />,
    );
    expect(view.getByRole("button", { name: "Save schedule" })).toBeDisabled();
  });

  it("triggers delete when an active schedule exists", () => {
    const onDelete = vi.fn();
    const view = renderComponent(
      <BackupScheduleForm
        disabled={false}
        saving={false}
        hasActiveSchedule
        onSave={vi.fn().mockResolvedValue(undefined)}
        onDelete={onDelete}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
