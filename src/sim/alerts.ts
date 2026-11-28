// Alertas por condição (permanecem enquanto a condição for verdadeira) e notificações
// efêmeras (eventos: marcha recusada, Autopilot desengatado etc.).

import type { AlertSeverity, VehicleAlert, VehicleNotification, VehicleSimState } from '@/types/vehicle';
import { DOOR_IDS, TIRE_IDS } from '@/types/vehicle';
import { mpsToKph } from './math';
import { TPMS_CRITICAL_PSI, TPMS_WARNING_PSI } from './tires';
import type { NoticeRequest } from './autopilot';

interface AlertDefinition {
  code: string;
  severity: AlertSeverity;
  title: string;
  message: (s: VehicleSimState) => string;
  active: (s: VehicleSimState) => boolean;
}

const TIRE_LABEL = { frontLeft: 'dianteiro esquerdo', frontRight: 'dianteiro direito', rearLeft: 'traseiro esquerdo', rearRight: 'traseiro direito' } as const;

const moving = (s: VehicleSimState) => Math.abs(s.drive.speedMps) > 0.8;

export const ALERT_CATALOG: readonly AlertDefinition[] = [
  {
    code: 'COL_collision',
    severity: 'critical',
    title: 'Colisão detectada',
    message: () => 'Verifique o veículo e os ocupantes. Pisca-alerta acionado.',
    active: (s) => s.world.collision,
  },
  {
    code: 'AEB_braking',
    severity: 'critical',
    title: 'Frenagem de emergência',
    message: () => 'Frenagem automática aplicada.',
    active: (s) => s.autopilot.aebActive,
  },
  {
    code: 'FCW_warning',
    severity: 'critical',
    title: 'Alerta de colisão frontal',
    message: (s) => `Tempo até colisão ${s.autopilot.timeToCollisionS?.toFixed(1) ?? '—'} s.`,
    active: (s) => s.autopilot.fcwActive && !s.autopilot.aebActive,
  },
  {
    code: 'AP_hands_escalated',
    severity: 'critical',
    title: 'Assuma o volante imediatamente',
    message: () => 'O Autosteer será desativado.',
    active: (s) => s.autopilot.mode === 'autosteer' && s.autopilot.nagLevel === 2,
  },
  {
    code: 'AP_hands_on',
    severity: 'warning',
    title: 'Aplique leve força ao volante',
    message: () => 'Mãos não detectadas.',
    active: (s) => s.autopilot.mode === 'autosteer' && s.autopilot.nagLevel === 1,
  },
  {
    code: 'TPMS_critical',
    severity: 'critical',
    title: 'Pneu com perda severa de pressão',
    message: (s) => {
      const t = TIRE_IDS.find((id) => s.tires[id].pressurePsi < TPMS_CRITICAL_PSI);
      return t ? `Pneu ${TIRE_LABEL[t]}: ${s.tires[t].pressurePsi.toFixed(0)} psi. Pare em local seguro.` : '';
    },
    active: (s) => TIRE_IDS.some((id) => s.tires[id].pressurePsi < TPMS_CRITICAL_PSI),
  },
  {
    code: 'TPMS_low',
    severity: 'warning',
    title: 'Pressão dos pneus baixa',
    message: (s) => {
      const t = TIRE_IDS.find((id) => s.tires[id].pressurePsi < TPMS_WARNING_PSI);
      return t ? `Pneu ${TIRE_LABEL[t]}: ${s.tires[t].pressurePsi.toFixed(0)} psi.` : '';
    },
    active: (s) => TIRE_IDS.some((id) => s.tires[id].pressurePsi < TPMS_WARNING_PSI && s.tires[id].pressurePsi >= TPMS_CRITICAL_PSI),
  },
  {
    code: 'BMS_critical',
    severity: 'critical',
    title: 'Bateria muito baixa',
    message: (s) => `${s.battery.socPercent.toFixed(0)}% — carregue agora. Potência reduzida.`,
    active: (s) => s.battery.socPercent < 5,
  },
  {
    code: 'BMS_low',
    severity: 'warning',
    title: 'Bateria baixa',
    message: (s) => `${s.battery.socPercent.toFixed(0)}% restante. Procure um carregador.`,
    active: (s) => s.battery.socPercent >= 5 && s.battery.socPercent < 15,
  },
  {
    code: 'DOOR_open_driving',
    severity: 'warning',
    title: 'Porta aberta',
    message: () => 'Feche todas as portas antes de continuar.',
    active: (s) => moving(s) && [...DOOR_IDS, 'frunk' as const, 'trunk' as const].some((id) => s.body.closures[id].position > 0.02),
  },
  {
    code: 'BELT_driver',
    severity: 'warning',
    title: 'Cinto do motorista desafivelado',
    message: () => 'Afivele o cinto de segurança.',
    active: (s) => moving(s) && !s.body.driverSeatbelt,
  },
  {
    code: 'LDW_departure',
    severity: 'warning',
    title: 'Saída de faixa',
    message: (s) => (s.autopilot.laneDeparture === 'left' ? 'Veículo cruzando a faixa à esquerda.' : 'Veículo cruzando a faixa à direita.'),
    active: (s) => s.autopilot.laneDeparture !== 'none',
  },
  {
    code: 'ROAD_off',
    severity: 'warning',
    title: 'Fora da pista',
    message: () => 'Retorne à pista com cuidado.',
    active: (s) => s.world.offRoad && moving(s),
  },
  {
    code: 'REGEN_limited',
    severity: 'info',
    title: 'Frenagem regenerativa limitada',
    message: (s) =>
      s.battery.socPercent > 90 ? 'Bateria quase cheia.' : `Bateria fria (${s.battery.packTempC.toFixed(0)} °C).`,
    active: (s) => s.drive.regenLimited && s.drive.gear !== 'P',
  },
  {
    code: 'BMS_heating',
    severity: 'info',
    title: 'Aquecendo a bateria',
    message: () => 'Desempenho e regeneração podem estar reduzidos.',
    active: (s) => s.battery.thermalMode === 'heating',
  },
  {
    code: 'OBSTACLE_accel',
    severity: 'info',
    title: 'Aceleração reduzida',
    message: () => 'Obstáculo detectado muito próximo.',
    active: (s) => s.drive.obstacleAccelLimited,
  },
  {
    code: 'SPD_exceeded',
    severity: 'info',
    title: 'Acima do limite de velocidade',
    message: (s) => `Limite ${s.world.speedLimitKph} km/h · atual ${mpsToKph(Math.abs(s.drive.speedMps)).toFixed(0)} km/h.`,
    active: (s) => s.autopilot.speedLimitExceeded,
  },
  {
    code: 'COP_active',
    severity: 'info',
    title: 'Proteção contra superaquecimento ativa',
    message: (s) => `Cabine em ${s.climate.cabinTempC.toFixed(0)} °C.`,
    active: (s) => s.climate.overheatProtectionActive,
  },
  {
    code: 'CHG_cable_locked',
    severity: 'info',
    title: 'Cabo de carregamento conectado',
    message: () => 'Desconecte o cabo para dirigir.',
    active: (s) => s.charging.cable !== null && s.drive.gear === 'P' && s.charging.status === 'complete',
  },
];

const SEVERITY_ORDER: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };

/** Avalia o catálogo, preservando o instante em que cada alerta surgiu. */
export function evaluateAlerts(state: VehicleSimState): VehicleAlert[] {
  const prev = new Map(state.alerts.map((a) => [a.code, a]));
  const next: VehicleAlert[] = [];
  for (const def of ALERT_CATALOG) {
    if (!def.active(state)) continue;
    next.push({
      code: def.code,
      severity: def.severity,
      title: def.title,
      message: def.message(state),
      raisedAtS: prev.get(def.code)?.raisedAtS ?? state.simTimeS,
    });
  }
  next.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  return next;
}

/** Acrescenta (ou renova) uma notificação efêmera. */
export function pushNotification(state: VehicleSimState, req: NoticeRequest): VehicleSimState {
  const duration = req.durationS ?? 4.5;
  const existing = state.notifications.find((n) => n.code === req.code);
  if (existing) {
    return {
      ...state,
      notifications: state.notifications.map((n) =>
        n.code === req.code ? { ...n, title: req.title, message: req.message, expiresAtS: state.simTimeS + duration } : n,
      ),
    };
  }
  const notification: VehicleNotification = {
    id: state.nextNotificationId,
    code: req.code,
    severity: req.severity,
    title: req.title,
    message: req.message,
    createdAtS: state.simTimeS,
    expiresAtS: state.simTimeS + duration,
  };
  return {
    ...state,
    notifications: [...state.notifications, notification].slice(-5),
    nextNotificationId: state.nextNotificationId + 1,
  };
}

export function pruneNotifications(state: VehicleSimState): VehicleNotification[] {
  if (state.notifications.every((n) => n.expiresAtS > state.simTimeS)) return state.notifications;
  return state.notifications.filter((n) => n.expiresAtS > state.simTimeS);
}
