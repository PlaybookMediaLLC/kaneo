import { emitOtelLog, safeErrorType, withSpan } from "../../otel";
import { sendWebhookDelivery } from "./send-webhook-delivery";

export function startWebhookWorker() {
  let running: Promise<unknown> | null = null;
  const tick = () => {
    if (running) return;
    running = withSpan("webhook.delivery.tick", {}, () => sendWebhookDelivery())
      .catch((error) => {
        // Database errors may embed payloads and encrypted secrets.
        emitOtelLog("error", "webhook.delivery.worker_failed", {
          error_type: safeErrorType(error),
        });
        console.error("Instance webhook delivery worker failed");
      })
      .finally(() => {
        running = null;
      });
  };
  const timer = setInterval(tick, 1_000);
  timer.unref();
  tick();
  return async () => {
    clearInterval(timer);
    await running;
  };
}
