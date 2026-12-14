# EV Cockpit OS — simulador estilo V12

PWA (iPad + laptop) que simula a interface e a engenharia de um sedã elétrico no estilo da
interface V12: física veicular, energia, carregamento, sistemas da carroceria, Autopilot
simulado, visualização 3D procedural, mapa com navegação, apps e Configurações completas.
Funciona offline (exceto os tiles do mapa, que ficam em cache após o primeiro uso).

> Projeto independente, sem afiliação com nenhuma montadora. Nenhum logotipo, fonte, som ou
> modelo 3D proprietário é usado: o carro, os ícones, a música e a cena são gerados no código.

## Capturas (iPad 12,9", paisagem)

| | |
| --- | --- |
| ![Estacionado](docs/screenshots/01-estacionado.png) | ![Autosteer e navegação](docs/screenshots/02-autosteer-navegacao.png) |
| Estacionado: botões 3D, marchas na borda, mapa | Autosteer + navegação para carregador (pré-condicionamento) |
| ![Energia](docs/screenshots/03-energia.png) | ![Controles](docs/screenshots/04-configuracoes-controles.png) |
| App Energia: consumo, autonomia, potência por sistema | Configurações → Controles |
| ![Autopilot](docs/screenshots/05-configuracoes-autopilot.png) | ![Carregamento](docs/screenshots/06-carregamento-supercharger.png) |
| Configurações → Autopilot | Carregamento DC com curva por SoC |
| ![Clima](docs/screenshots/07-climatizacao.png) | ![Mídia](docs/screenshots/08-midia.png) |
| Climatização completa | Mídia com música generativa (WebAudio) |
| ![Câmeras](docs/screenshots/09-cameras.png) | ![Carregadores](docs/screenshots/10-carregadores.png) |
| Câmeras renderizadas da cena 3D | Carregadores na rota com SoC na chegada |
| ![Arcade](docs/screenshots/11-arcade.png) | ![Tema claro](docs/screenshots/12-tema-claro-volante-virtual.png) |
| Arcade (jogo original, só em P) | Tema claro + volante e pedais virtuais |
| ![Software](docs/screenshots/13-software.png) | |
| Software: versão, hardware e atualização simulada | |

## Rodar

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # testes do motor de física e da navegação (Vitest)
npm run build    # build de produção + service worker
```

Demonstrações por URL: `?demo=parked|doors|charging|drive|autosteer|lanechange|night|rain|trip`,
`?app=camera|media|browser|arcade|energy|chargers|climate|settings`,
`?tab=controls|pedals|charging|autopilot|display|safety|trips|software|service`,
`?nav=charger|city`, `?theme=dark|light`, `?controls=0|1`, `?cam=threeQuarter|side|front|rear|top|rearLeft`.

## Controles

- **iPad**: arraste o seletor da borda esquerda (cima = D, baixo = R, segurar = N, botão P);
  volante virtual, pedais analógicos e setas (gaveta de apps → Volante virtual); arraste as
  temperaturas e o volume no dock; gire/aproxime o carro em P com um ou dois dedos.
- **Teclado**: `W/S/A/D` ou setas dirigem · `Espaço` freio · `E` stalk para baixo
  (D · 1× TACC · 2× Autosteer) · `Q` stalk para cima (R / desengata) · `P` park · `N` neutro ·
  `Z/X` setas · `H` alerta · `L` faróis · `K` limpador · `+/-` velocidade · `[ ]` distância ·
  `F/T/C` frunk/porta-malas/porta de carga · `U` trava.

Arquitetura, convenções físicas e regras de design: [`CLAUDE.md`](CLAUDE.md).
