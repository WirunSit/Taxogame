import { describe, it, expect } from 'vitest';
import { KeyEngine } from '../src/lab/KeyEngine';
import key from '../src/data/key.json';
import animals from '../src/data/animals.json';
import mystery from '../src/data/mystery.json';
import phyla from '../src/data/phyla.json';
import type { KeyData } from '../src/core/types';

const eng = () => new KeyEngine(key as KeyData);

describe('KeyEngine', () => {
  it('every animal path leads to its phylum', () => {
    for (const a of animals) expect(eng().walk(a.path), a.id).toBe(a.phylum);
  });
  it('every mystery path leads to its phylum', () => {
    for (const m of mystery) expect(eng().walk(m.path), m.id).toBe(m.phylum);
  });
  it('check() accepts only the correct choice at each step', () => {
    for (const a of [...animals, ...mystery]) {
      const e = eng();
      for (const step of a.path) {
        const c = step.split(':')[1] as 'a' | 'b';
        const wrong = c === 'a' ? 'b' : 'a';
        expect(e.check(a.path, c)).toBe(true);
        expect(e.check(a.path, wrong)).toBe(false);
        e.advance(c);
      }
    }
  });
  it('every phylum is reachable and in phyla.json', () => {
    const ids = new Set(phyla.map(p => p.id));
    const leaves = Object.values((key as KeyData).nodes).flatMap(n => [n.a.next, n.b.next]).filter(n => n.startsWith('PHYLUM:')).map(n => n.slice(7));
    for (const l of leaves) expect(ids.has(l), l).toBe(true);
    expect(new Set(leaves).size).toBe(phyla.length);
  });
  it('animal ids are unique and each zone has spawn or station', () => {
    const ids = animals.map(a => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(animals.length).toBe(32);
    for (const a of animals) expect(Boolean((a as any).spot || (a as any).station), a.id).toBe(true);
  });
  it('mystery covers 9 distinct phyla', () => {
    expect(new Set(mystery.map(m => m.phylum)).size).toBe(9);
  });
});
