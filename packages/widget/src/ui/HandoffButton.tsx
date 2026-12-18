import { useState } from "react";
import { useT } from "./i18n/useT.js";

export function HandoffButton({
  onHandoff,
  handedOff,
  offline,
}: {
  onHandoff: () => Promise<unknown>;
  handedOff: boolean;
  offline: boolean;
}) {
  const t = useT();
  const [handoffPending, setHandoffPending] = useState(false);
  const [handoffError, setHandoffError] = useState("");
  const handleHandoff = async () => {
    if (handedOff || handoffPending || offline) return;
    setHandoffPending(true);
    setHandoffError("");
    try {
      await onHandoff();
    } catch {
      setHandoffError(t("Could not connect to a person. Please try again."));
    } finally {
      setHandoffPending(false);
    }
  };
  return (
    <div className="qb-handoff-bar">
      <button
        type="button"
        className="qb-handoff-button"
        disabled={handedOff || handoffPending || offline}
        onClick={() => void handleHandoff()}
      >
        {handedOff
          ? t("Handed off to the team")
          : handoffPending
            ? t("Connecting you with the team…")
            : t("Talk to a person")}
      </button>
      {handoffError && (
        <p className="qb-form-error" role="alert">
          {handoffError}
        </p>
      )}
    </div>
  );
}
