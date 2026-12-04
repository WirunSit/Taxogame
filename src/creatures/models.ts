import type { ModelSpec } from '../core/types';
import type { CModel } from './procedural/kit';
import * as soft from './procedural/soft';
import * as hard from './procedural/hard';

const builders: Record<string, (o: any) => CModel> = {
  worm: soft.worm, leech: soft.leech, nematode: soft.nematode, flatworm: soft.flatworm, sponge: soft.sponge,
  hydra: soft.hydra, rotifer: soft.rotifer, jelly: soft.jelly, anemone: soft.anemone, braincoral: soft.braincoral,
  urchin: soft.urchin, seastar: soft.seastar, cucumber: soft.cucumber, xmasworm: soft.xmasworm, squirt: soft.squirt,
  snail: hard.snail, clam: hard.clam, octopus: hard.octopus, beetle: hard.beetle, centipede: hard.centipede,
  shrimp: hard.shrimp, crab: hard.crab, scorpion: hard.scorpion, fish: hard.fish, frog: hard.frog, bird: hard.bird,
};

/** สร้างโมเดลจากข้อมูล model ใน animals.json / mystery.json */
export function buildModel(spec: ModelSpec): CModel {
  const b = builders[spec.type];
  if (!b) { console.warn('unknown model', spec.type); return soft.sponge({ form: 'blob', color: '#888' }); }
  return b(spec);
}
export const modelTypes = Object.keys(builders);
