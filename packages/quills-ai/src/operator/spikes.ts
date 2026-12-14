import type {
  DetectOperationalSpikesOptions,
  OperatorSpikeAlert,
  OperatorSpikeSeverity,
  OperatorTimeBucket,
} from "./schemas.js";

const SEVERITY_RANK: Record<OperatorSpikeSeverity, number> = {
  critical: 3,
  warning: 2,
  info: 1,
};

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function meanAndStdDev(values: readonly number[]): {
  mean: number;
  stdDev: number;
} {
  if (values.length === 0) return { mean: 0, stdDev: 0 };
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return { mean, stdDev: Math.sqrt(variance) };
}

function resolveEscalationRate(bucket: OperatorTimeBucket): number {
  if (typeof bucket.escalationRate === "number") {
    return bucket.escalationRate;
  }
  if (bucket.volume <= 0 || typeof bucket.escalations !== "number") {
    return 0;
  }
  return Math.min(1, bucket.escalations / bucket.volume);
}

function classifyByThresholds(
  zScore: number | null,
  magnitude: number,
  floors: { critical: number; warning: number; info: number },
): OperatorSpikeSeverity | null {
  if ((zScore !== null && zScore >= 3) || magnitude >= floors.critical) {
    return "critical";
  }
  if ((zScore !== null && zScore >= 2) || magnitude >= floors.warning) {
    return "warning";
  }
  if ((zScore !== null && zScore >= 1.5) || magnitude >= floors.info) {
    return "info";
  }
  return null;
}

function detectVolumeSpike(
  baseline: readonly OperatorTimeBucket[],
  recent: readonly OperatorTimeBucket[],
  bucketLabel: string,
  minVolumeDelta: number,
): OperatorSpikeAlert | null {
  const { mean, stdDev } = meanAndStdDev(baseline.map((b) => b.volume));
  const current = meanAndStdDev(recent.map((b) => b.volume)).mean;
  const delta = current - mean;
  if (delta < minVolumeDelta) return null;

  const zScore = stdDev > 0 ? (current - mean) / stdDev : null;
  const ratio = mean > 0 ? current / mean : null;
  const severity = classifyByThresholds(zScore, ratio ?? 0, {
    critical: 2.5,
    warning: 1.75,
    info: 1.4,
  });
  const effectiveSeverity =
    severity ??
    (mean === 0 ? (delta >= minVolumeDelta * 2 ? "warning" : "info") : null);
  if (!effectiveSeverity) return null;

  return {
    metric: "volume",
    severity: effectiveSeverity,
    currentValue: roundTo(current, 2),
    baselineMean: roundTo(mean, 2),
    baselineStdDev: roundTo(stdDev, 2),
    delta: roundTo(delta, 2),
    zScore: zScore !== null ? roundTo(zScore, 2) : null,
    ratio: ratio !== null ? roundTo(ratio, 2) : null,
    bucketLabel,
    summary: `Conversation volume rose to ${roundTo(current, 1)} vs baseline ${roundTo(mean, 1)}.`,
  };
}

function detectEscalationSpike(
  baseline: readonly OperatorTimeBucket[],
  recent: readonly OperatorTimeBucket[],
  bucketLabel: string,
  minDelta: number,
): OperatorSpikeAlert | null {
  const { mean, stdDev } = meanAndStdDev(baseline.map(resolveEscalationRate));
  const current = meanAndStdDev(recent.map(resolveEscalationRate)).mean;
  const delta = current - mean;
  if (delta < minDelta) return null;

  const zScore = stdDev > 0 ? (current - mean) / stdDev : null;
  const ratio = mean > 0 ? current / mean : null;
  const severity = classifyByThresholds(zScore, delta, {
    critical: 0.25,
    warning: 0.15,
    info: minDelta,
  });
  if (!severity) return null;

  return {
    metric: "escalation_rate",
    severity,
    currentValue: roundTo(current, 4),
    baselineMean: roundTo(mean, 4),
    baselineStdDev: roundTo(stdDev, 4),
    delta: roundTo(delta, 4),
    zScore: zScore !== null ? roundTo(zScore, 2) : null,
    ratio: ratio !== null ? roundTo(ratio, 2) : null,
    bucketLabel,
    summary: `Escalation rate rose to ${roundTo(current * 100, 1)}% vs baseline ${roundTo(mean * 100, 1)}%.`,
  };
}

function detectQaScoreDrop(
  baseline: readonly OperatorTimeBucket[],
  recent: readonly OperatorTimeBucket[],
  bucketLabel: string,
  minDrop: number,
): OperatorSpikeAlert | null {
  const baselineScores = baseline
    .map((b) => b.averageQaScore)
    .filter((v): v is number => typeof v === "number");
  const recentScores = recent
    .map((b) => b.averageQaScore)
    .filter((v): v is number => typeof v === "number");
  if (baselineScores.length === 0 || recentScores.length === 0) {
    return null;
  }

  const { mean, stdDev } = meanAndStdDev(baselineScores);
  const current = meanAndStdDev(recentScores).mean;
  const drop = mean - current;
  if (drop < minDrop) return null;

  const dropZ = stdDev > 0 ? drop / stdDev : null;
  const ratio = mean > 0 ? current / mean : null;
  const severity = classifyByThresholds(dropZ, drop, {
    critical: 20,
    warning: 12,
    info: minDrop,
  });
  if (!severity) return null;

  return {
    metric: "qa_score_drop",
    severity,
    currentValue: roundTo(current, 2),
    baselineMean: roundTo(mean, 2),
    baselineStdDev: roundTo(stdDev, 2),
    delta: roundTo(current - mean, 2),
    zScore: dropZ !== null ? roundTo(-dropZ, 2) : null,
    ratio: ratio !== null ? roundTo(ratio, 2) : null,
    bucketLabel,
    summary: `QA average score dropped to ${roundTo(current, 1)} vs baseline ${roundTo(mean, 1)}.`,
  };
}

/**
 * Detects volume spikes, escalation-rate spikes, and QA score drops by comparing
 * the recent window against baseline mean and standard deviation.
 */
export function detectOperationalSpikes(
  buckets: readonly OperatorTimeBucket[],
  options: DetectOperationalSpikesOptions = {},
): OperatorSpikeAlert[] {
  const recentWindowSize = Math.max(1, options.recentWindowSize ?? 1);
  if (buckets.length <= recentWindowSize) {
    return [];
  }

  const baseline = buckets.slice(0, buckets.length - recentWindowSize);
  const recent = buckets.slice(buckets.length - recentWindowSize);
  const bucketLabel = recent[recent.length - 1]!.label;

  const candidates = [
    detectVolumeSpike(
      baseline,
      recent,
      bucketLabel,
      options.minVolumeDelta ?? 5,
    ),
    detectEscalationSpike(
      baseline,
      recent,
      bucketLabel,
      options.minEscalationRateDelta ?? 0.08,
    ),
    detectQaScoreDrop(
      baseline,
      recent,
      bucketLabel,
      options.minQaScoreDrop ?? 8,
    ),
  ].filter((alert): alert is OperatorSpikeAlert => alert !== null);

  return candidates.sort((a, b) => {
    const rankDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (rankDiff !== 0) return rankDiff;
    const zDiff = Math.abs(b.zScore ?? 0) - Math.abs(a.zScore ?? 0);
    if (zDiff !== 0) return zDiff;
    return Math.abs(b.delta) - Math.abs(a.delta);
  });
}
