# CLAUDE.md — EV Cockpit OS (simulador estilo V12)

Simulador web (PWA) de uma interface automotiva no estilo da interface V12 dos
sedãs/SUVs elétricos (layout Model 3/Y), com telemetria, física veicular,
sistemas da carroceria, Autopilot simulado e visualização 3D procedural.
Roda em iPad (gestos touch, tela cheia, paisagem) e em laptops (teclado).

> Projeto independente, sem afiliação com nenhuma montadora. **Não usar**
> logotipos, fontes proprietárias, sons, ícones ou modelos 3D extraídos de
> produtos reais. Tudo aqui é desenhado/gerado no código. Nomes de recursos
> (Autosteer, TACC, Sentry etc.) são usados de forma descritiva.

## Stack

| Camada | Tecnologia |
| --- | --- |
| Core | React 19, TypeScript 5.9 (strict), Vite 8 |
| Estilo | Tailwind CSS v4 (`@tailwindcss/vite`, tokens em `src/index.css`) |
| 3D | three.js, `@react-three/fiber` 9, `@react-three/drei` 10 |
| Estado | Zustand 5 (`persist` em `localStorage`) |
| Ícones/Mapas | `lucide-react`, MapLibre GL JS (Fase 3) |
| PWA | `vite-plugin-pwa` (fullscreen + landscape, Workbox offline) |
| Testes | Vitest (módulos puros de `src/sim`) |

Comandos: `npm run dev` · `npm run build` · `npm test` · `npm run typecheck` · `npm run lint`.

## Fases

1. **Fase 1 — Telemetria + Física** (concluída): `src/sim/*`, `src/store/*`, `src/hooks/*`.
2. **Fase 2 — 3D procedural + cena FSD** (concluída): `src/components/3d/*`.
3. **Fase 3 — UI V12** (concluída): split-screen 35/65, dock inferior touch, seletor de
   marchas por arrasto, mapa MapLibre com navegação na rodovia simulada, apps flutuantes
   (Câmeras, Mídia, Navegador, Arcade, Energia, Carregadores, Clima) e Configurações
   completas (inclui Serviço com telemetria crua e atualização de software simulada).

## Arquitetura

```
src/
  config/        especificação física do veículo, software, modelo 3D (procedural | glb)
  types/         tipos do domínio (VehicleSimState, Gear, ClosureId…)
  sim/           MOTOR DE SIMULAÇÃO — funções puras, sem React, testáveis
    math.ts            utilitários numéricos (clamp, approach, lerp, tabela)
    random.ts          PRNG determinístico (mulberry32) para estrada/tráfego
    powertrain.ts      pedal → força (curva torque/potência, regen one-pedal, Creep/Roll/Hold)
    dynamics.ts        dinâmica longitudinal + cinemática bicicleta em coordenadas de Frenet
    battery.ts         OCV × SoC, tensão/corrente do pack, térmica, limites, autonomia
    charging.ts        curvas DC/AC, LED da porta, tempo até o limite
    climate.ts         modelo térmico da cabine, bomba de calor (COP), aquecedores
    tires.ts           TPMS: pressão × temperatura (Gay-Lussac), vazamento
    lights.ts          farol automático, farol alto auto, setas (auto-cancelamento), freio/ré
    wipers.ts          sensor de chuva, ciclos intermitentes/contínuos
    environment.ts     hora do dia, elevação solar, clima, temperatura externa
    road.ts            rodovia procedural infinita (clotoides, limites, obras)
    navigation.ts      POIs na rodovia (carregadores, cidades, serviços), ETA, SoC na chegada
    geo.ts             projeção mundo (m) ↔ lat/lon do "GPS simulado" (origem em SIM_ORIGIN)
    traffic.ts         tráfego IDM + troca de faixa (MOBIL simplificado)
    autopilot.ts       TACC, Autosteer, troca de faixa automática, FCW/AEB, BSD, LDW, nag
    alerts.ts          catálogo de alertas por condição + notificações efêmeras
    commands.ts        regras de comando (marcha, travas, portas, carregamento, stalk)
    simulation.ts      `stepSimulation(state, input, dt)` — compõe todos os subsistemas
  store/
    carStore.ts        Zustand: estado completo + ações + `tick(dt)` + persistência
    inputStore.ts      entradas do motorista (pedais, volante) — não persistido
    uiStore.ts         estado da UI: app aberto, destino, mapa, mídia, volume, brilho, update
    energyStore.ts     histórico de consumo (amostra a cada 100 m) para o app Energia
  hooks/
    useSimulationLoop.ts   rAF com passo fixo (120 Hz) + catch-up quando a aba volta
    useKeyboardControls.ts teclado → inputStore / comandos
    useNavigationAutomation.ts pré-condicionamento, chegada, aviso de carga insuficiente
    useSoftwareUpdater.ts      máquina de estados da atualização de software simulada
  components/
    3d/scene/      Canvas, iluminação, ambiente, câmera (órbita P ↔ perseguição D/R)
    3d/car/        carro procedural (loft paramétrico), rodas, luzes, portas, interior, GLB
    3d/parked/     botões 3D flutuantes (frunk, porta-malas, trava, porta de carga)
    3d/fsd/        estrada, faixas, caminho Autosteer, tráfego, cones, placas, chuva
    controls/      controles virtuais touch (volante, pedais, setas, Autopilot)
    ui/
      layout/      AppShell, LeftPanel, StatusCluster, GearSelector, TopBar, AlertStack
      dock/        Dock (temperaturas/volume por arrasto, bancos, apps, gaveta)
      map/         MapView (MapLibre), estilo próprio, camadas do simulador, NavPanels
      apps/        AppWindow + Câmeras, Mídia (WebAudio generativo), Navegador, Arcade,
                   Energia, Carregadores, Clima
      settings/    SettingsApp, abas, SoftwareTab, TelemetryPanel (Serviço)
      primitives.tsx  Toggle, Segmented, Slider, SettingRow… (alvos ≥ 44 px)
  dev/scenarios.ts cenários de demonstração por URL (?demo=, ?app=, ?tab=, ?nav=…)
```

### Fluxo de dados

```
teclado/touch ──► inputStore ─┐
                              ├─► useSimulationLoop (120 Hz fixo) ─► stepSimulation() ─► carStore.set()
ações da UI ──► carStore ─────┘                                                        │
                                                    3D: useFrame + getState() (sem re-render)
                                                    UI: seletores Zustand (re-render por fatia)
```

Regras:
- **Toda regra de negócio fica em `src/sim`** (puro). Componentes não calculam física.
- `stepSimulation` não muta: devolve um novo `VehicleSimState`.
- Componentes 3D leem estado de alta frequência via `useCarStore.getState()` dentro de
  `useFrame`; só assinam com seletor o que é discreto (ex.: farol ligado, marcha).
- Persistência via `partialize`: configurações, SoC/energia, odômetro, viagens, travas,
  climatização, modos de luz/limpador, TPMS, ambiente. Dinâmica (velocidade, tráfego) nunca.
  Ao reidratar: marcha `P`, velocidade 0.

## Convenções físicas (obrigatórias)

- **SI internamente**: m, s, kg, N, W, °C. Conversões só na borda (`kph`, `psi`, `kWh`).
- **Eixos 3D**: Y para cima; o carro aponta para **−Z**; direita = +X.
  Yaw ψ positivo = giro anti-horário visto de cima (= virar à **esquerda**).
  Frente do carro com yaw ψ: `(−sin ψ, 0, −cos ψ)`; esquerda: `(−cos ψ, 0, sin ψ)`.
- **Volante e rodas**: ângulo positivo = esquerda. Entrada "direita" do usuário é negativa.
- **Frenet**: `s` = distância ao longo do eixo da via; `d` = deslocamento lateral, positivo
  para a esquerda; `ψr` = yaw relativo à tangente. Curvatura κ > 0 = curva à esquerda.
  - `ṡ = v·cos ψr / (1 − κ·d)`, `ḋ = v·sin ψr`, `ψ̇r = v·tan δ / L − κ·ṡ`.
- **Faixas**: 3 faixas de 3,6 m; índice 0 = mais à esquerda. Centro da faixa i: `d = (1 − i)·3,6`.
- **Velocidade** `speedMps` é assinada (negativa em ré).
- **Potência** `packPowerKw` positiva = descarga, negativa = regen/carga.
- **Origem do carro**: no chão, no centro do entre-eixos. Eixo dianteiro em `z = −L/2`.

## Engenharia do veículo (`config/vehicleSpec.ts`)

Valores de referência de um sedã elétrico AWD de longa autonomia (ordem de grandeza
pública, não dados de fabricante): massa 1.900 kg, Cd 0,23, A 2,22 m², entre-eixos
2,875 m, roda 0,334 m, redução 9:1, 324 kW pico, ~15 kN de tração, regen 80 kW,
bateria 75 kWh úteis (96s), consumo nominal 132 Wh/km.

Automação implementada (todas em `src/sim`):
- **Marcha**: sair de P exige freio; P só abaixo de 3 km/h; D↔R só abaixo de 8 km/h;
  cabo conectado bloqueia sair de P; **Auto-Park** ao abrir a porta do motorista parado.
- **Stalk**: baixo = D; em D, 1× = TACC, 2× rápido = Autosteer; cima = R ou desengata.
- **Travas**: trava ao arrancar (> 8 km/h), destrava em P (configuráveis), espelhos recolhem.
- **Fechamentos**: frunk/porta-malas/porta de carga só em P; portas não abrem > 5 km/h.
- **Autopilot**: TACC (IDM com distância 1–7), Autosteer (pure pursuit + feedforward de
  curvatura), troca de faixa pela seta com checagem de ponto cego, nag de mãos no volante
  com strike, limite de 140 km/h, FCW (sensibilidade) e AEB, LDW/assistência, aviso de
  limite de velocidade, aceleração reduzida por obstáculo, stop & go.
- **Energia**: OCV×SoC, R interna, I²R, regen limitado por SoC alto/bateria fria,
  bomba de calor com COP, cargas auxiliares, autonomia nominal × projetada.
- **Carregamento**: Supercharger (curva DC até 250 kW), AC 11 kW, portátil 7,4 kW,
  limite de carga, LED da porta, trava do cabo, fechamento automático da porta.
- **Clima/luz/limpador/TPMS**: proteção contra superaquecimento da cabine, faróis
  automáticos pela elevação solar, farol alto automático, setas com auto-cancelamento,
  limpador automático pelo sensor de chuva, alertas de pressão de pneu.

## Engenharia 3D

- Carro **procedural** (`components/3d/car/bodyGeometry.ts`): superfície paramétrica
  `P(u, t)` — `u` ao longo do comprimento, `t` ao redor da seção (0 = fundo, 1 = teto) —
  "loftada" em malha. Portas, frunk e porta-malas são **recortes da mesma grade**, então
  fecham sem frestas e abrem com pivô na dobradiça. Mesmo geometry, dois materiais:
  `FrontSide` (pintura) e `BackSide` (acabamento interno escuro).
- Caixas de roda: a seção é truncada por `zArch(u)`, gerando os arcos na silhueta.
- Rodas: pneu por `LatheGeometry`, aro aero por `ExtrudeGeometry` com furos; Ackermann real.
- Luzes: faixas que acompanham a superfície (ribbons por amostragem de `P(u,t)`),
  feixe volumétrico dos faróis, luz de freio por desaceleração (inclui regen > 1,3 m/s²).
- **GLB futuro**: `config/vehicleModel.ts` → `source: 'gltf'` + `url`. Nós com nomes
  convencionais (`door_fl`, `wheel_fl`, `frunk`… ver `public/models/README.md`) recebem
  as mesmas animações. Falha de carga cai para o procedural.
- Câmera: `P` → órbita (touch/mouse, sem pan, limites polares); `D/R/N` → perseguição
  traseira-superior. A cena é **ego-cêntrica**: o carro fica na origem e o mundo é
  transformado pelo inverso da pose do ego (precisão float32 em viagens longas).
- Estrada em pedaços (chunks) de 50 m com vértices locais ao pedaço.
- Performance iPad: sem pós-processamento, sombras por contato só em P, sombra "blob"
  em D, `dpr` limitado a 2, geometrias memoizadas e descartadas.

## Regras de design (UI V12)

- Modo escuro padrão: fundo `#000`/`#111`, superfícies `#1c1c1e`, texto `#f5f5f7`,
  secundário `#8e8e93`, acento azul `#3e6ae1`, Autosteer azul `#2f7bff`, alerta `#e82127`,
  âmbar `#f5a623`, verde de carga `#30d158`. Modo claro: fundo `#f2f2f2`, texto `#171a20`.
- Tipografia: Inter Variable (self-hosted). Números de velocidade em peso 500, tabular.
- Cantos 12–16 px, sem sombras pesadas, transições 200–300 ms `ease-out`.
- Alvos de toque ≥ 44 px; gestos com Pointer Events + `setPointerCapture`;
  `touch-action: none` em superfícies arrastáveis; sem zoom por pinça na página.
- Layout: painel esquerdo 35% (3D, velocímetro, marchas na borda esquerda, bateria,
  telltales) | painel direito 65% (mapa, busca, carregadores, apps flutuantes).
  Dock inferior fixo: temperatura motorista/passageiro (arrastar), bancos, volume, apps.
- Tema: variáveis CSS em `index.css` (`[data-theme=dark|light]`), aplicadas pelo AppShell;
  classes Tailwind `bg-ui-*`/`text-ui-*` leem as variáveis (`@theme inline`).
- Mapa: tiles vetoriais OpenFreeMap (sem chave) com estilo próprio; se falharem, cai para
  estilo offline (só a rodovia simulada e os POIs). O worker do MapLibre é apontado via
  `?url` (o pré-empacotamento do Vite quebra o caminho relativo).
- Apps abrem um por vez (`uiStore.openApp`) em `AppWindow` sobre o mapa.
- Textos da UI em pt-BR.

## Convenções de código

- TypeScript strict, sem `any`. Sem `// TODO`/placeholders: código entregue funciona.
- Funções de `src/sim` recebem estado + `dt` e retornam estado novo; cobrir com Vitest.
- Componentes React em PascalCase, um componente principal por arquivo.
- Imports com alias `@/` → `src/`.
- Commits em português, imperativo, escopo entre colchetes opcional.
