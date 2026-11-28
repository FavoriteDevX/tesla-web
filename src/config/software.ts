// Identificação de software/hardware exibida em Configurações → Software (Fase 3).

export const SOFTWARE_INFO = {
  version: '2026.44.6',
  releaseChannel: 'Avançado',
  uiGeneration: 'V12',
  navigationDataVersion: 'BR-2026.40',
  autopilotComputer: 'Computador de condução autônoma — geração 4',
  infotainment: 'MCU3 — processador x86 de 8 núcleos, GPU dedicada',
  cameras: 8,
  radar: 'Ausente (visão pura)',
  ultrasonicSensors: 0,
  vin: 'SIMWEB00000000001',
  buildId: import.meta.env.MODE,
} as const;
