// Condition alerts (active while the condition holds) and ephemeral notifications
// (events: gear change refused, Autopilot disengaged, etc.).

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

const TIRE_LABEL = { frontLeft: 'front left', frontRight: 'front right', rearLeft: 'rear left', rearRight: 'rear right' } as const;

const moving = (s: VehicleSimState) => Math.abs(s.drive.speedMps) > 0.8;

export const ALERT_CATALOG: readonly AlertDefinition[] = [
  {
    code: 'COL_collision',
    severity: 'critical',
    title: 'Collision detected',
    message: () => 'Check the vehicle and occupants. Hazard lights on.',
    active: (s) => s.world.collision,
  },
  {
    code: 'AEB_braking',
    severity: 'critical',
    title: 'Emergency braking',
    message: () => 'Automatic braking applied.',
    active: (s) => s.autopilot.aebActive,
  },
  {
    code: 'FCW_warning',
    severity: 'critical',
    title: 'Forward collision warning',
    message: (s) => `Time to collision ${s.autopilot.timeToCollisionS?.toFixed(1) ?? '—'} s.`,
    active: (s) => s.autopilot.fcwActive && !s.autopilot.aebActive,
  },
  {
    code: 'AP_hands_escalated',
    severity: 'critical',
    title: 'Take over immediately',
    message: () => 'Autosteer will disengage.',
    active: (s) => s.autopilot.mode === 'autosteer' && s.autopilot.nagLevel === 2,
  },
  {
    code: 'AP_hands_on',
    severity: 'warning',
    title: 'Apply slight turning force to the wheel',
    message: () => 'Hands not detected.',
    active: (s) => s.autopilot.mode === 'autosteer' && s.autopilot.nagLevel === 1,
  },
  {
    code: 'TPMS_critical',
    severity: 'critical',
    title: 'Severe tire pressure loss',
    message: (s) => {
      const t = TIRE_IDS.find((id) => s.tires[id].pressurePsi < TPMS_CRITICAL_PSI);
      return t ? `${TIRE_LABEL[t][0].toUpperCase()}${TIRE_LABEL[t].slice(1)} tire: ${s.tires[t].pressurePsi.toFixed(0)} psi. Pull over safely.` : '';
    },
    active: (s) => TIRE_IDS.some((id) => s.tires[id].pressurePsi < TPMS_CRITICAL_PSI),
  },
  {
    code: 'TPMS_low',
    severity: 'warning',
    title: 'Low tire pressure',
    message: (s) => {
      const t = TIRE_IDS.find((id) => s.tires[id].pressurePsi < TPMS_WARNING_PSI);
      return t ? `${TIRE_LABEL[t][0].toUpperCase()}${TIRE_LABEL[t].slice(1)} tire: ${s.tires[t].pressurePsi.toFixed(0)} psi.` : '';
    },
    active: (s) => TIRE_IDS.some((id) => s.tires[id].pressurePsi < TPMS_WARNING_PSI && s.tires[id].pressurePsi >= TPMS_CRITICAL_PSI),
  },
  {
    code: 'BMS_critical',
    severity: 'critical',
    title: 'Battery critically low',
    message: (s) => `${s.battery.socPercent.toFixed(0)}% — charge now. Power reduced.`,
    active: (s) => s.battery.socPercent < 5,
  },
  {
    code: 'BMS_low',
    severity: 'warning',
    title: 'Low battery',
    message: (s) => `${s.battery.socPercent.toFixed(0)}% remaining. Find a charger.`,
    active: (s) => s.battery.socPercent >= 5 && s.battery.socPercent < 15,
  },
  {
    code: 'DOOR_open_driving',
    severity: 'warning',
    title: 'Door open',
    message: () => 'Close all doors before continuing.',
    active: (s) => moving(s) && [...DOOR_IDS, 'frunk' as const, 'trunk' as const].some((id) => s.body.closures[id].position > 0.02),
  },
  {
    code: 'BELT_driver',
    severity: 'warning',
    title: 'Driver seat belt unfastened',
    message: () => 'Fasten your seat belt.',
    active: (s) => moving(s) && !s.body.driverSeatbelt,
  },
  {
    code: 'LDW_departure',
    severity: 'warning',
    title: 'Lane departure',
    message: (s) => (s.autopilot.laneDeparture === 'left' ? 'Vehicle crossing the lane line on the left.' : 'Vehicle crossing the lane line on the right.'),
    active: (s) => s.autopilot.laneDeparture !== 'none',
  },
  {
    code: 'ROAD_off',
    severity: 'warning',
    title: 'Off the road',
    message: () => 'Return to the road carefully.',
    active: (s) => s.world.offRoad && moving(s),
  },
  {
    code: 'REGEN_limited',
    severity: 'info',
    title: 'Regenerative braking limited',
    message: (s) =>
      s.battery.socPercent > 90 ? 'Battery nearly full.' : `Cold battery (${s.battery.packTempC.toFixed(0)} °C).`,
    active: (s) => s.drive.regenLimited && s.drive.gear !== 'P',
  },
  {
    code: 'BMS_heating',
    severity: 'info',
    title: 'Heating the battery',
    message: () => 'Performance and regeneration may be reduced.',
    active: (s) => s.battery.thermalMode === 'heating',
  },
  {
    code: 'OBSTACLE_accel',
    severity: 'info',
    title: 'Acceleration reduced',
    message: () => 'Obstacle detected very close.',
    active: (s) => s.drive.obstacleAccelLimited,
  },
  {
    code: 'SPD_exceeded',
    severity: 'info',
    title: 'Above the speed limit',
    message: (s) => `Limit ${s.world.speedLimitKph} km/h · current ${mpsToKph(Math.abs(s.drive.speedMps)).toFixed(0)} km/h.`,
    active: (s) => s.autopilot.speedLimitExceeded,
  },
  {
    code: 'COP_active',
    severity: 'info',
    title: 'Cabin overheat protection active',
    message: (s) => `Cabin at ${s.climate.cabinTempC.toFixed(0)} °C.`,
    active: (s) => s.climate.overheatProtectionActive,
  },
  {
    code: 'CHG_cable_locked',
    severity: 'info',
    title: 'Charge cable connected',
    message: () => 'Unplug the cable to drive.',
    active: (s) => s.charging.cable !== null && s.drive.gear === 'P' && s.charging.status === 'complete',
  },
];

const SEVERITY_ORDER: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };

/** Evaluates the catalog, preserving when each alert was first raised. */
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

/** Adds (or refreshes) an ephemeral notification. */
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
