import animalsRaw from '../data/animals.json';
import mysteryRaw from '../data/mystery.json';
import phylaRaw from '../data/phyla.json';
import keyRaw from '../data/key.json';
import configRaw from '../data/config.json';
import missionsRaw from '../data/missions.json';
import type { Animal, Config, KeyData, MissionsData, Mystery, Phylum, ModeCfg } from './types';

const params = new URLSearchParams(location.search);
const stored = (() => { try { return JSON.parse(localStorage.getItem('pq_teacher_cfg') || '{}'); } catch { return {}; } })();

export const config: Config = { ...(configRaw as Config), ...stored };
// ครูปรับได้ผ่าน URL: ?mode=quick&rotifera=0&board=0&endpoint=...&room=BIO-541
if (params.get('mode') === 'quick' || params.get('mode') === 'standard') config.mode = params.get('mode') as any;
if (params.has('rotifera')) config.enableRotifera = params.get('rotifera') !== '0';
if (params.has('board')) config.showLeaderboard = params.get('board') !== '0';
if (params.get('endpoint')) config.sheetsEndpoint = params.get('endpoint')!;
export const urlRoom = params.get('room') || '';
export const urlWait = params.get('wait') === '1';
export const debug = params.get('debug') === '1';

export const key = keyRaw as KeyData;
export const allPhyla = phylaRaw as Phylum[];
export const phyla = allPhyla.filter(p => config.enableRotifera || p.id !== 'Rotifera');
export const phylumById: Record<string, Phylum> = Object.fromEntries(allPhyla.map(p => [p.id, p]));
export const animals = (animalsRaw as Animal[]).filter(a => config.enableRotifera || a.phylum !== 'Rotifera');
export const animalById: Record<string, Animal> = Object.fromEntries(animals.map(a => [a.id, a]));
export const mysteries = mysteryRaw as Mystery[];
export const missions = missionsRaw as MissionsData;
export function modeCfg(): ModeCfg { return config.modes[config.mode]; }
export function minFor(phylumId: string): number { return phylumById[phylumId]?.bonus ? 0 : modeCfg().minPerPhylum; }
export function fullFor(phylumId: string): number {
  const inGame = animals.filter(a => a.phylum === phylumId).length;
  return Math.min(phylumById[phylumId]?.full ?? inGame, inGame);
}
export const corePhyla = () => phyla.filter(p => !p.bonus);

export function isTrick(a: { tags?: string[] }) { return !!a.tags?.includes('trick'); }
export function isRare(a: { tags?: string[] }) { return !!a.tags?.includes('rare'); }
export function isMicro(a: { tags?: string[] }) { return !!a.tags?.includes('micro'); }
export function symmetryOf(path: string[], phylum: string): 'none' | 'radial' | 'bilateral' {
  if (phylum === 'Porifera') return 'none';
  return path.includes('K2:a') ? 'radial' : 'bilateral';
}
export function larvaOf(phylum: string): 'tadpole' | 'bipinnaria' | 'trochophore' | 'nauplius' | 'none' {
  switch (phylum) {
    case 'Chordata': return 'tadpole';
    case 'Echinodermata': return 'bipinnaria';
    case 'Annelida': case 'Mollusca': return 'trochophore';
    case 'Arthropoda': return 'nauplius';
    default: return 'none';
  }
}
