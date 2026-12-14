export const lightModes = ['day', 'night'] as const;
export type LightMode = typeof lightModes[number];
export function isLightMode(value: string): value is LightMode {
  return lightModes.some(mode => mode === value);
}
