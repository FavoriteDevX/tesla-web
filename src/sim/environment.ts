// Environment: simulated clock, solar elevation (declination + hour angle),
// weather presets with smooth transitions, outside temperature with a daily cycle.

import type { EnvironmentState, WeatherPreset } from '@/types/vehicle';
import { DEG, clamp, lowPass, smoothstep } from './math';
import { SIM_ORIGIN } from './geo';

export const WEATHER_TARGETS: Record<WeatherPreset, { rain: number; cloud: number; tempDelta: number }> = {
  clear: { rain: 0, cloud: 0.08, tempDelta: 1.5 },
  cloudy: { rain: 0, cloud: 0.7, tempDelta: -1 },
  rain: { rain: 0.42, cloud: 0.92, tempDelta: -3.5 },
  storm: { rain: 0.92, cloud: 1, tempDelta: -5 },
};

export function solarElevationDeg(latitudeDeg: number, dayOfYear: number, timeOfDayH: number): number {
  const decl = 23.44 * Math.sin(((2 * Math.PI) / 365) * (284 + dayOfYear)) * DEG;
  const hourAngle = (timeOfDayH - 12) * 15 * DEG;
  const lat = latitudeDeg * DEG;
  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle);
  return Math.asin(clamp(sinEl, -1, 1)) / DEG;
}

export function baseOutsideTempC(timeOfDayH: number, dayOfYear: number, latitudeDeg = SIM_ORIGIN.lat): number {
  // Summer peaks around day 196 in the northern hemisphere and day 15 in the southern one.
  const summerDay = latitudeDeg >= 0 ? 196 : 15;
  const seasonal = 3.5 * Math.cos(((dayOfYear - summerDay) / 365) * 2 * Math.PI);
  const daily = 5.5 * Math.sin(((timeOfDayH - 9) / 24) * 2 * Math.PI);
  return 21 + seasonal + daily;
}

export function stepEnvironment(prev: EnvironmentState, dt: number): EnvironmentState {
  let timeOfDayH = prev.timeOfDayH + (dt * prev.timeScale) / 3600;
  let dayOfYear = prev.dayOfYear;
  while (timeOfDayH >= 24) {
    timeOfDayH -= 24;
    dayOfYear = (dayOfYear % 365) + 1;
  }
  const target = WEATHER_TARGETS[prev.weather];
  const rainIntensity = lowPass(prev.rainIntensity, target.rain, 18, dt);
  const cloudCover = lowPass(prev.cloudCover, target.cloud, 25, dt);
  const sunElevationDeg = solarElevationDeg(prev.latitudeDeg, dayOfYear, timeOfDayH);
  const tempTarget = baseOutsideTempC(timeOfDayH, dayOfYear, prev.latitudeDeg) + target.tempDelta + prev.outsideTempOffsetC;
  const outsideTempC = lowPass(prev.outsideTempC, tempTarget, 90, dt);
  const ambientLight = smoothstep(-6, 12, sunElevationDeg) * (1 - 0.55 * cloudCover);
  // Hysteresis so the headlights do not flicker at dusk.
  const isDark = prev.isDark ? ambientLight < 0.2 : ambientLight < 0.14;
  return { ...prev, timeOfDayH, dayOfYear, rainIntensity, cloudCover, sunElevationDeg, outsideTempC, ambientLight, isDark };
}

export function dayOfYearFrom(date: Date): number {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const now = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((now - start) / 86400000);
}

export function createEnvironment(now: Date): EnvironmentState {
  const dayOfYear = dayOfYearFrom(now);
  const timeOfDayH = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  const latitudeDeg = SIM_ORIGIN.lat;
  const sunElevationDeg = solarElevationDeg(latitudeDeg, dayOfYear, timeOfDayH);
  const ambientLight = smoothstep(-6, 12, sunElevationDeg) * (1 - 0.55 * 0.08);
  return {
    timeOfDayH,
    dayOfYear,
    latitudeDeg,
    timeScale: 1,
    weather: 'clear',
    rainIntensity: 0,
    cloudCover: 0.08,
    outsideTempC: baseOutsideTempC(timeOfDayH, dayOfYear) + WEATHER_TARGETS.clear.tempDelta,
    outsideTempOffsetC: 0,
    sunElevationDeg,
    trafficDensity: 0.55,
    ambientLight,
    isDark: ambientLight < 0.14,
  };
}
