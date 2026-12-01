import { CEIL_Y, GROUND_Y, LOGICAL_W } from '../config/constants';

/**
 * 1 Three.js world unit = 20 logical pixels.
 * Ground sits at Y = 0, Ceiling sits at Y = (GROUND_Y - CEIL_Y) / 20 = 19.5.
 * Screen X center (640px) maps to X = 0.
 */
export const PX_PER_UNIT = 20;
export const CEIL_WORLD_Y = (GROUND_Y - CEIL_Y) / PX_PER_UNIT; // 19.5

export function toWorldX(px: number): number {
  return (px - LOGICAL_W * 0.5) / PX_PER_UNIT;
}

export function toWorldY(py: number): number {
  return (GROUND_Y - py) / PX_PER_UNIT;
}

export function toWorldSize(px: number): number {
  return px / PX_PER_UNIT;
}
