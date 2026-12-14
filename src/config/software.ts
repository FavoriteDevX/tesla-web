// Software/hardware identification shown in Settings → Software.

export const SOFTWARE_INFO = {
  version: '2026.44.6',
  releaseChannel: 'Advanced',
  uiGeneration: 'V12',
  navigationDataVersion: 'BR-2026.40',
  autopilotComputer: 'Autonomous driving computer — generation 4',
  infotainment: 'MCU3 — 8-core x86 processor, dedicated GPU',
  cameras: 8,
  radar: 'None (vision only)',
  ultrasonicSensors: 0,
  vin: 'SIMWEB00000000001',
  buildId: import.meta.env.MODE,
} as const;
