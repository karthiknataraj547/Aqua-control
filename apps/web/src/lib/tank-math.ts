export type TankShape = "rectangular" | "cylindrical" | "custom";

export interface TankGeometryInput {
  shape: TankShape;
  capacityLiters: number;
  heightCm: number;
  diameterCm?: number | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  emptyDistanceCm: number;
  fullDistanceCm: number;
}

export interface TankVolumeResult {
  levelPct: number;
  volumeLiters: number;
  valid: boolean;
}

/**
 * Mirrors firmware `aq_compute_tank_reading` so cloud, mobile & ESP32 agree
 * on exact volume in litres computed from tank geometry.
 */
export function computeTankVolume(
  cfg: TankGeometryInput,
  distanceCm: number
): TankVolumeResult {
  if (
    !Number.isFinite(distanceCm) ||
    cfg.emptyDistanceCm <= cfg.fullDistanceCm ||
    distanceCm < 1 ||
    distanceCm > cfg.emptyDistanceCm + 25
  ) {
    return { levelPct: 0, volumeLiters: 0, valid: false };
  }

  const rawPct =
    ((cfg.emptyDistanceCm - distanceCm) / (cfg.emptyDistanceCm - cfg.fullDistanceCm)) * 100;
  const levelPct = Math.min(100, Math.max(0, rawPct));
  const waterHeightCm = (levelPct / 100) * cfg.heightCm;

  let volumeLiters = 0;
  if (cfg.shape === "cylindrical" && cfg.diameterCm && cfg.diameterCm > 0) {
    const r = cfg.diameterCm / 2;
    volumeLiters = (Math.PI * r * r * waterHeightCm) / 1000;
  } else if (
    cfg.shape === "rectangular" &&
    cfg.lengthCm &&
    cfg.lengthCm > 0 &&
    cfg.widthCm &&
    cfg.widthCm > 0
  ) {
    volumeLiters = (cfg.lengthCm * cfg.widthCm * waterHeightCm) / 1000;
  } else {
    volumeLiters = (levelPct / 100) * cfg.capacityLiters;
  }

  return {
    levelPct: Number(levelPct.toFixed(2)),
    volumeLiters: Number(Math.min(cfg.capacityLiters, Math.max(0, volumeLiters)).toFixed(2)),
    valid: true,
  };
}

export function estimateMinutesToFull(
  currentLiters: number,
  capacityLiters: number,
  fillRateLitersPerMin: number
): number | null {
  if (fillRateLitersPerMin <= 0.1 || currentLiters >= capacityLiters) return null;
  return Math.round((capacityLiters - currentLiters) / fillRateLitersPerMin);
}
