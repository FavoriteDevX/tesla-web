// 3D vehicle model source. 'procedural' works without any external file.
// To use a GLB: put the file in public/models/ and switch `source` to 'gltf'.
// The expected node names are listed in public/models/README.md.

export type VehicleModelSource = 'procedural' | 'gltf';

export interface VehicleModelConfig {
  source: VehicleModelSource;
  /** URL relative to public/ (e.g. '/models/sedan.glb'). */
  gltfUrl: string;
  /** Scale applied to the GLB so it ends up in meters. */
  gltfScale: number;
  /** Y rotation (rad) to align the GLB with the project −Z axis. */
  gltfYawOffset: number;
  /** GLB node mapping → animated parts. */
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
