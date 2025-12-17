
export type ObstacleShape = 'circle' | 'rectangle' | 'umbrella' | 'text' | 'image';

export interface RainConfig {
  rainColor: string;
  splashColor: string;
  dropSpeed: number; // 0.5 to 2.0 multiplier
  dropSize: number; // 0.5 to 2.0 multiplier
  rainDensity: number; // Spawn rate
  wind: number; // Horizontal drift
  glowIntensity: number; // Shadow blur amount
  mistIntensity: number; // Opacity/Amount of mist
  obstacleEnabled: boolean;
  obstacleShape: ObstacleShape;
  obstacleThickness: number; // Stroke width of the revealed obstacle
  obstacleScale: number; // Scale multiplier for the obstacle
  customText: string; // Text to render for 'text' shape
  customImage: string | null; // Base64 data URL for 'image' shape
}

export const DEFAULT_CONFIG: RainConfig = {
  rainColor: '#a5b4fc', // Indigo-300ish
  splashColor: '#6366f1', // Indigo-500
  dropSpeed: 1.0,
  dropSize: 1.0,
  rainDensity: 8,
  wind: 0,
  glowIntensity: 15,
  mistIntensity: 30,
  obstacleEnabled: true,
  obstacleShape: 'circle',
  obstacleThickness: 2.0,
  obstacleScale: 1.0,
  customText: 'RAIN',
  customImage: null,
};
