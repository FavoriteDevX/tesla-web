# EV Cockpit OS — simulador estilo V12

PWA (iPad + laptop) que simula a interface e a engenharia de um sedã elétrico no estilo da
interface V12: física veicular, energia, carregamento, sistemas da carroceria, Autopilot
simulado e visualização 3D procedural. Funciona offline, sem arquivos 3D externos.

> Projeto independente, sem afiliação com nenhuma montadora. Nenhum logotipo, fonte, som ou
> modelo 3D proprietário é usado: o carro, os ícones e a cena são gerados no código.

## Capturas (iPad 12,9", paisagem)

| | |
| --- | --- |
| ![Estacionado + Modo Serviço](docs/screenshots/01-estacionado-modo-servico.png) | ![Portas, frunk e porta-malas](docs/screenshots/02-portas-frunk-portamalas.png) |
| Estacionado, com telemetria do Modo Serviço | Portas, frunk e porta-malas articulados |
| ![Vista lateral](docs/screenshots/03-vista-lateral.png) | ![Supercharger](docs/screenshots/04-supercharger.png) |
| Carroceria procedural (loft paramétrico) | Supercharger: 185 kW, LED e cabo |
| ![Autosteer](docs/screenshots/05-autosteer-telemetria.png) | ![Troca de faixa](docs/screenshots/06-troca-de-faixa.png) |
| Autosteer + TACC com telemetria | Troca de faixa automática pela seta |
| ![Noite](docs/screenshots/07-noite-farois.png) | ![Chuva](docs/screenshots/08-chuva.png) |
| Faróis automáticos à noite | Chuva, limpador automático, pista molhada |

## Rodar

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # testes do motor de física (Vitest)
npm run build    # build de produção + service worker
```

Cenários de demonstração por URL: `?demo=parked|doors|charging|drive|autosteer|lanechange|night|rain`,
câmera `?cam=threeQuarter|side|front|rear|top|rearLeft`, `?service=0` (recolhe o Modo Serviço),
`?nocontrols` (oculta controles touch).

## Controles

- **iPad**: volante arrastável (multi-volta), pedais analógicos, stalk R/D/P/N, setas, alerta.
  Gire/aproxime o carro em P com um ou dois dedos.
- **Teclado**: `W/S/A/D` ou setas dirigem · `Espaço` freio · `E` stalk para baixo
  (D · 1× TACC · 2× Autosteer) · `Q` stalk para cima (R / desengata) · `P` park · `N` neutro ·
  `Z/X` setas · `H` alerta · `L` faróis · `K` limpador · `+/-` velocidade · `[ ]` distância ·
  `F/T/C` frunk/porta-malas/porta de carga · `U` trava.

Arquitetura, convenções físicas e regras de design: [`CLAUDE.md`](CLAUDE.md).
