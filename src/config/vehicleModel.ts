// Fonte do modelo 3D do veículo. 'procedural' funciona sem nenhum arquivo externo.
// Para usar um GLB: coloque o arquivo em public/models/ e troque `source` para 'gltf'.
// Os nomes de nós esperados estão em public/models/README.md.

export type VehicleModelSource = 'procedural' | 'gltf';

export interface VehicleModelConfig {
  source: VehicleModelSource;
  /** URL relativa ao public/ (ex.: '/models/sedan.glb'). */
  gltfUrl: string;
  /** Escala aplicada ao GLB para que fique em metros. */
  gltfScale: number;
  /** Rotação Y (rad) para alinhar o GLB ao eixo −Z do projeto. */
  gltfYawOffset: number;
  /** Mapeamento de nós do GLB → peças animadas. */
  nodeNames: {
    doorFrontLeft: string;
    doorFrontRight: string;
    doorRearLeft: string;
    doorRearRight: string;
    frunk: string;
    trunk: string;
    chargePort: string;
    wheelFrontLeft: string;
    wheelFrontRight: string;
    wheelRearLeft: string;
    wheelRearRight: string;
    steeringWheel: string;
    brakeLights: string;
    headlights: string;
  };
}

export const VEHICLE_MODEL: VehicleModelConfig = {
  source: 'procedural',
  gltfUrl: '/models/sedan.glb',
  gltfScale: 1,
  gltfYawOffset: 0,
  nodeNames: {
    doorFrontLeft: 'door_fl',
    doorFrontRight: 'door_fr',
    doorRearLeft: 'door_rl',
    doorRearRight: 'door_rr',
    frunk: 'frunk',
    trunk: 'trunk',
    chargePort: 'charge_port',
    wheelFrontLeft: 'wheel_fl',
    wheelFrontRight: 'wheel_fr',
    wheelRearLeft: 'wheel_rl',
    wheelRearRight: 'wheel_rr',
    steeringWheel: 'steering_wheel',
    brakeLights: 'brake_lights',
    headlights: 'headlights',
  },
};
