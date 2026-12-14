// Catálogo de apps do dock/gaveta.

import type { ReactNode } from 'react';
import { BarChart3, Camera, Fan, Gamepad2, Globe, Music2, Settings, Zap } from 'lucide-react';
import type { AppId } from '@/store/uiStore';

export interface AppEntry {
  id: AppId;
  label: string;
  icon: ReactNode;
}

export const APPS: AppEntry[] = [
  { id: 'camera', label: 'Câmeras', icon: <Camera size={24} /> },
  { id: 'media', label: 'Mídia', icon: <Music2 size={24} className="text-ui-green" /> },
  { id: 'browser', label: 'Navegador', icon: <Globe size={24} className="text-[#5aa9ff]" /> },
  { id: 'arcade', label: 'Arcade', icon: <Gamepad2 size={24} className="text-[#c77dff]" /> },
  { id: 'energy', label: 'Energia', icon: <BarChart3 size={24} className="text-ui-amber" /> },
  { id: 'chargers', label: 'Carregadores', icon: <Zap size={24} className="text-ui-alert" /> },
  { id: 'climate', label: 'Clima', icon: <Fan size={24} /> },
  { id: 'settings', label: 'Configurações', icon: <Settings size={24} /> },
];
