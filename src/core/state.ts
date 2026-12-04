import type { PhaseId } from './types';

export interface ClassRec { wrongs: number; method: 'full' | 'fast' | 'backup'; first: boolean; reasonOk?: boolean; revealed?: boolean; xp: number }
export interface BossRec { id: string; correct: boolean; errorNode?: string }
export interface GameState {
  v: number; sessionId: string;
  player: { nick: string; cls: string; no: string; room: string; look: number };
  phase: PhaseId; phaseLeft: number; elapsed: number; started: boolean;
  xp: number; combo: number; hintsUsed: number;
  scanned: Record<string, { rain: boolean; careful: boolean }>;
  classified: Record<string, ClassRec>;
  backups: string[];
  medals: string[]; gold: string[];
  sideDone: Record<string, number>;
  achievements: string[];
  radialSym: string[];
  careful: number;
  boss: { items: BossRec[]; order: string[]; done: boolean };
  tutorialStep: number;
  completedMain: string[];
  sentFinal: boolean;
}

export function newState(): GameState {
  return {
    v: 1, sessionId: Math.random().toString(36).slice(2, 10) + Date.now().toString(36),
    player: { nick: '', cls: '', no: '', room: '', look: 0 },
    phase: 'tutorial', phaseLeft: 0, elapsed: 0, started: false,
    xp: 0, combo: 0, hintsUsed: 0,
    scanned: {}, classified: {}, backups: [], medals: [], gold: [], sideDone: {}, achievements: [],
    radialSym: [], careful: 0,
    boss: { items: [], order: [], done: false },
    tutorialStep: 0, completedMain: [], sentFinal: false,
  };
}

export let S: GameState = newState();
export function setState(s: GameState) { S = s; }

const KEY = 'pq_save_v1';
export function saveGame() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* quota */ } }
export function loadSave(): GameState | null {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && s.v === 1 ? s : null; } catch { return null; }
}
export function clearSave() { localStorage.removeItem(KEY); }
