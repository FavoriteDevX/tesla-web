# External 3D models (optional)

The simulator works without any file here: the car is generated procedurally.
To use your own model (authored by you or under a license that allows it):

1. Export a `.glb` in meters, with the car facing **−Z**, Y up,
   origin on the ground at the center of the wheelbase.
2. Save it as `public/models/sedan.glb`.
3. In `src/config/vehicleModel.ts`, set `source` to `'gltf'`.

Expected nodes (each node's pivot must sit on its hinge/axle):

| Node | Animation |
| --- | --- |
| `door_fl`, `door_fr`, `door_rl`, `door_rr` | Y rotation (opens ±63°) |
| `frunk` | X rotation (+52°) |
| `trunk` | X rotation (−77°) |
| `charge_port` | Y rotation |
| `wheel_fl`, `wheel_fr`, `wheel_rl`, `wheel_rr` | X spin + Y steering (front, Ackermann) |
| `steering_wheel` | Z rotation |

If the file is missing or fails to load, the procedural model is used automatically.
