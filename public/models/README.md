# Modelos 3D externos (opcional)

O simulador funciona sem nenhum arquivo aqui: o carro é gerado proceduralmente.
Para usar um modelo próprio (autoria sua ou com licença que permita uso):

1. Exporte um `.glb` em metros, com o carro apontando para **−Z**, Y para cima,
   origem no chão no centro do entre-eixos.
2. Salve como `public/models/sedan.glb`.
3. Em `src/config/vehicleModel.ts`, troque `source` para `'gltf'`.

Nós esperados (o pivô de cada nó deve estar na dobradiça/eixo):

| Nó | Animação |
| --- | --- |
| `door_fl`, `door_fr`, `door_rl`, `door_rr` | rotação Y (abre ±63°) |
| `frunk` | rotação X (+52°) |
| `trunk` | rotação X (−77°) |
| `charge_port` | rotação Y |
| `wheel_fl`, `wheel_fr`, `wheel_rl`, `wheel_rr` | giro X + esterço Y (dianteiras, Ackermann) |
| `steering_wheel` | rotação Z |

Se o arquivo faltar ou falhar ao carregar, o modelo procedural é usado automaticamente.
