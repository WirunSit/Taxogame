export type Choice = 'a' | 'b';
export interface KeyOption { label: string; img: string; next: string }
export interface KeyNode { text: string; tool: ToolId; hint: string; confirm?: string; a: KeyOption; b: KeyOption }
export interface KeyData { start: string; nodes: Record<string, KeyNode> }
export type ToolId = 'magnifier' | 'symmetry' | 'crosssection' | 'larva' | 'microscope';
export type CrossType = 'none' | 'diploblast' | 'acoelomate' | 'pseudocoelomate' | 'coelomate' | 'chordate';

export interface ModelSpec { type: string; [k: string]: any }

export interface Animal {
  id: string; th: string; en: string; phylum: string; zone: 'A' | 'B' | 'C';
  tags: string[]; cross: CrossType; path: string[]; fact: string; fakeName: string | null;
  spot?: [number, number]; y?: number; yAbs?: number; prop?: string; cover?: 'log' | 'rock';
  rainOnly?: boolean; needsLight?: boolean; station?: string; behavior?: string;
  mag: number; look: string; model: ModelSpec;
}
export interface Mystery { id: string; th: string; en: string; phylum: string; path: string[]; cross: CrossType; look: string; model: ModelSpec }
export interface Phylum { id: string; th: string; icon: string; color: string; full: number; confusers: string[]; traits: string[]; fact: string; bonus?: boolean }

export interface ModeCfg { tutorial: number; zoneA: number; zoneB: number; zoneC: number; labField: number; labFinal: number; boss: number; bossCount: number; minPerPhylum: number }
export interface Config {
  mode: 'standard' | 'quick'; modes: Record<string, ModeCfg>; enableRotifera: boolean; showLeaderboard: boolean;
  language: string; sheetsEndpoint: string; ranks: number[]; rankNames: string[]; airSeconds: number;
  rain: { firstAt: number; every: number; duration: number };
}
export interface SideQuest { id: string; icon: string; title: string; giver: string; desc: string; learn: string; xp: number; zone: string; cond: any }
export interface MainMission { id: string; title: string; desc: string; phase: string; zone?: string; count?: number; micro?: number }
export interface Achievement { id: string; icon: string; title: string; desc: string }
export interface MissionsData { main: MainMission[]; side: SideQuest[]; achievements: Achievement[] }

export type PhaseId = 'tutorial' | 'zoneA' | 'lab1' | 'zoneB' | 'lab2' | 'zoneC' | 'labFinal' | 'boss' | 'summary';
