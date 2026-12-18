import { CalendarClock, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";

export interface BackupScheduleInput {
  cadence: "daily" | "weekly" | "monthly";
  endpoint: string;
  bucket: string;
  prefix: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
}

function BackupCredentialInputs({
  disabled,
  accessKeyId,
  secretAccessKey,
  onAccessKeyChange,
  onSecretKeyChange,
}: {
  disabled: boolean;
  accessKeyId: string;
  secretAccessKey: string;
  onAccessKeyChange: (v: string) => void;
  onSecretKeyChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Input
        className="flex-1"
        aria-label="Access Key ID"
        placeholder="Access Key ID"
        value={accessKeyId}
        disabled={disabled}
        onChange={(e) => onAccessKeyChange(e.target.value)}
      />
      <Input
        className="flex-1"
        type="password"
        aria-label="Secret Access Key"
        placeholder="Secret Access Key"
        value={secretAccessKey}
        disabled={disabled}
        onChange={(e) => onSecretKeyChange(e.target.value)}
      />
    </div>
  );
}

function BackupDestinationInputs({
  disabled,
  cadence,
  endpoint,
  bucket,
  region,
  prefix,
  onCadenceChange,
  onEndpointChange,
  onBucketChange,
  onRegionChange,
  onPrefixChange,
}: {
  disabled: boolean;
  cadence: "daily" | "weekly" | "monthly";
  endpoint: string;
  bucket: string;
  region: string;
  prefix: string;
  onCadenceChange: (v: "daily" | "weekly" | "monthly") => void;
  onEndpointChange: (v: string) => void;
  onBucketChange: (v: string) => void;
  onRegionChange: (v: string) => void;
  onPrefixChange: (v: string) => void;
}) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Select
          value={cadence}
          onValueChange={(v) => {
            if (v) onCadenceChange(v as "daily" | "weekly" | "monthly");
          }}
        >
          <SelectTrigger className="w-28" aria-label="Backup cadence">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="daily">Daily</SelectItem>
            <SelectItem value="weekly">Weekly</SelectItem>
            <SelectItem value="monthly">Monthly</SelectItem>
          </SelectContent>
        </Select>
        <Input
          className="flex-1"
          aria-label="S3 or R2 destination endpoint"
          placeholder="https://account.r2.cloudflarestorage.com"
          value={endpoint}
          disabled={disabled}
          onChange={(e) => onEndpointChange(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Input
          className="flex-1"
          aria-label="Bucket name"
          placeholder="Bucket name"
          value={bucket}
          disabled={disabled}
          onChange={(e) => onBucketChange(e.target.value)}
        />
        <Input
          className="w-28"
          aria-label="Region"
          placeholder="Region"
          value={region}
          disabled={disabled}
          onChange={(e) => onRegionChange(e.target.value)}
        />
        <Input
          className="w-32"
          aria-label="Prefix"
          placeholder="Prefix"
          value={prefix}
          disabled={disabled}
          onChange={(e) => onPrefixChange(e.target.value)}
        />
      </div>
    </>
  );
}

export function BackupScheduleForm({
  disabled,
  saving,
  hasActiveSchedule,
  onSave,
  onDelete,
}: {
  disabled: boolean;
  saving: boolean;
  hasActiveSchedule: boolean;
  onSave: (input: BackupScheduleInput) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [cadence, setCadence] = useState<"daily" | "weekly" | "monthly">(
    "weekly",
  );
  const [endpoint, setEndpoint] = useState("");
  const [bucket, setBucket] = useState("");
  const [prefix, setPrefix] = useState("backups/");
  const [region, setRegion] = useState("auto");
  const [accessKeyId, setAccessKeyId] = useState("");
  const [secretAccessKey, setSecretAccessKey] = useState("");

  const canSave =
    !disabled &&
    !saving &&
    Boolean(endpoint.trim()) &&
    Boolean(bucket.trim()) &&
    accessKeyId.trim().length >= 4 &&
    secretAccessKey.trim().length >= 8;

  const handleSave = async () => {
    const ok = await onSave({
      cadence,
      endpoint,
      bucket,
      prefix,
      region,
      accessKeyId,
      secretAccessKey,
    });
    if (ok) {
      setAccessKeyId("");
      setSecretAccessKey("");
    }
  };

  return (
    <div className="grid max-w-md gap-2">
      <BackupDestinationInputs
        disabled={disabled}
        cadence={cadence}
        endpoint={endpoint}
        bucket={bucket}
        region={region}
        prefix={prefix}
        onCadenceChange={setCadence}
        onEndpointChange={setEndpoint}
        onBucketChange={setBucket}
        onRegionChange={setRegion}
        onPrefixChange={setPrefix}
      />
      <BackupCredentialInputs
        disabled={disabled}
        accessKeyId={accessKeyId}
        secretAccessKey={secretAccessKey}
        onAccessKeyChange={setAccessKeyId}
        onSecretKeyChange={setSecretAccessKey}
      />
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={!canSave}
          onClick={() => void handleSave()}
        >
          <CalendarClock className="size-3.5" aria-hidden="true" />
          Save schedule
        </Button>
        {hasActiveSchedule ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={onDelete}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            Delete
          </Button>
        ) : null}
      </div>
    </div>
  );
}
