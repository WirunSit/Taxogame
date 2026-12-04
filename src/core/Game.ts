import * as THREE from 'three';
import { S, setState, newState, saveGame, loadSave, clearSave } from './state';
import { animals, animalById, phyla, missions, modeCfg, config, minFor, phylumById, urlRoom, urlWait, isMicro } from './data';
import type { PhaseId } from './types';
import { Input } from './input';
import { bus } from './events';
import { sfx, setRain, speak } from './audio';
import { settings } from './settings';
import { World, TENTS, VENTS, STATIONS } from '../world/World';
import { zoneAt, ZONE_NAME, heightAt, groundAt, FIG } from '../world/Terrain';
import { Rain } from '../world/Weather';
import { Player } from '../player/Player';
import { Zeo } from '../player/Avatar';
import { Creature, SKITTISH } from '../creatures/Creature';
import { TIME } from '../creatures/procedural/kit';
import { buildModel } from '../creatures/models';
import { hud, $, anyScreen, closeScreen, modal } from '../ui/hud';
import { openFieldBook, openQuests, openSummary, openStart, openIntro, openMenu, openTeacherLocal, npcLine, setSendState } from '../ui/screens';
import { lab } from '../lab/Lab';
import { boss } from '../lab/Boss';
import { bakeStatic, bakeGroup } from '../world/bake';
import { openMicroscope } from '../systems/Microscope';
import { recordScan, zoneCollected, zoneMicro, classifiedCount, comboMult, stars, unclassified, displayName, unlock } from '../systems/Progress';
import { sendScore, leaderboard, pollControl } from '../net/sheetsApi';

const ORDER: PhaseId[] = ['tutorial', 'zoneA', 'lab1', 'zoneB', 'lab2', 'zoneC', 'labFinal', 'boss', 'summary'];
const PHASE_TIME = (p: PhaseId) => { const m = modeCfg(); return ({ tutorial: m.tutorial, zoneA: m.zoneA, lab1: m.labField, zoneB: m.zoneB, lab2: m.labField, zoneC: m.zoneC, labFinal: m.labFinal, boss: m.boss, summary: 0 } as Record<PhaseId, number>)[p]; };
const ZONE_OF: Partial<Record<PhaseId, 'A' | 'B' | 'C'>> = { zoneA: 'A', zoneB: 'B', zoneC: 'C' };
const ENTRY: Record<string, [number, number, number]> = { A: [0, -47, Math.PI], B: [-58, 0, -Math.PI / 2], C: [58, 0, Math.PI / 2], base: [0, 15, Math.PI] };
const LAB_OF: Partial<Record<PhaseId, keyof typeof TENTS>> = { lab1: 'A', lab2: 'B', labFinal: 'base', tutorial: 'base' };

export class Game {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(70, 1, 0.1, 600);
  input: Input; world!: World; player!: Player; zeo = new Zeo(); rain!: Rain;
  creatures: Creature[] = []; clock = new THREE.Clock(); t = 0;
  playing = false; paused = false; flashlight = false; flash!: THREE.SpotLight;
  scanT = 0; scanTarget: Creature | null = null; diveScans = 0; warned = false; raining = false;
  arrow!: THREE.Mesh; scanRing!: THREE.Mesh; lastSave = 0; lastPoll = 0; lastCtl = 0; zone = 'base';
  radar: CanvasRenderingContext2D; tutorialSaid = new Set<string>(); cabinetCount: Record<string, number> = {};
  waitingTeacher = false; fpsAcc = 0; fpsN = 0; lowAuto = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !settings.low, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(settings.low ? 1 : Math.min(1.5, devicePixelRatio));
    this.renderer.shadowMap.enabled = !settings.low; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.input = new Input(canvas);
    this.radar = ($('#radar') as HTMLCanvasElement).getContext('2d')!;
    addEventListener('resize', () => this.resize()); this.resize();
    this.scene.fog = new THREE.Fog('#cfe7ef', 60, 230);
  }

  resize() { const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  /** สร้างโลก (เรียกครั้งเดียวหลังผู้เล่นกดเริ่ม) */
  build(look: number) {
    const reserved: [number, number][] = [...animals.filter(a => a.spot).map(a => a.spot!), ...Object.values(STATIONS).map(s => [s.pos.x, s.pos.z] as [number, number]), [FIG.x, FIG.z]];
    this.world = new World(this.scene, reserved);
    this.player = new Player(look, this.world.colliders);
    if (stars() === 3 && S.boss.done) this.player.avatar.setGold();
    this.scene.add(this.player.avatar.group, this.zeo.group);
    for (const a of animals) if (a.spot) this.creatures.push(new Creature(a, this.scene));
    for (const c of this.creatures) if (S.scanned[c.a.id]) c.scanned = true;
    // รวม mesh ฉากนิ่งเพื่อลด draw call (ข้ามของที่ขยับ)
    const skip = new Set<THREE.Object3D>([this.world.tree.group, this.world.sky, this.player.avatar.group, this.zeo.group, ...this.world.npcs.map(n => n.obj)]);
    for (const c of this.creatures) { skip.add(c.root); skip.add(c.bang); if (c.cover) skip.add(c.cover); }
    bakeStatic(this.scene, skip); this.world.npcs.forEach(n => bakeGroup(n.obj));
    this.rain = new Rain(this.scene);
    this.flash = new THREE.SpotLight('#fff8e0', 0, 22, 0.45, 0.5, 1); this.scene.add(this.flash, this.flash.target);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1, 3).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#FFD54A', transparent: true, opacity: 0.85 }));
    this.arrow.scale.set(1, 0.3, 1.2); this.scene.add(this.arrow);
    this.scanRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 6, 40), new THREE.MeshBasicMaterial({ color: '#30E0F0', transparent: true, opacity: 0.85 }));
    this.scanRing.rotation.x = Math.PI / 2; this.scanRing.visible = false; this.scene.add(this.scanRing);
    this.player.onAirOut = () => hud.zeo('อากาศหมด! ลอยกลับขึ้นผิวน้ำก่อนนะ');
    this.player.onSurface = () => { this.diveScans = 0; };
    // ของที่จำแนกแล้ว → ใส่ตู้ + กิ่งเรืองแสง
    for (const id of Object.keys(S.classified)) this.placeInCabinet(id);
    this.refreshTree();
    bus.on('xp', (n: number, why: string) => { hud.xp(S.xp); hud.combo(comboMult()); if (n) hud.toast(`${n > 0 ? '+' : ''}${n} XP • ${why}`, n > 0 ? 'xp' : 'bad'); lab.tick(); });
    bus.on('combo', (m: number) => { sfx.combo(); hud.toast(`🔥 คอมโบ! คะแนน x${m}`, 'gold'); });
    bus.on('medal', (ph: string) => { sfx.medal(); hud.toast(`🏅 เหรียญไฟลัม ${phylumById[ph].th}! กิ่งต้นไม้สว่างขึ้น`, 'gold'); this.refreshTree(); this.checkMain(); });
    bus.on('gold', (ph: string) => { hud.toast(`🌟 ครบชุด ${phylumById[ph].th}! กิ่งเป็นสีทอง`, 'gold'); this.refreshTree(); });
    bus.on('side', (q: any, xp: number) => { sfx.medal(); hud.banner(`${q.icon} ภารกิจรองสำเร็จ!`, `${q.title} +${xp} XP`); });
    bus.on('achievement', (a: any) => { if (a) { sfx.medal(); hud.toast(`${a.icon} ได้เหรียญ "${a.title}"`, 'gold'); } });
    bus.on('classified', (a: any) => { this.placeInCabinet(a.id); this.checkMain(); saveGame(); });
    bus.on('scanned', () => this.checkMain());
    hud.xp(S.xp); hud.combo(comboMult());
  }

  placeInCabinet(id: string) {
    const a = animalById[id]; if (!a) return;
    const n = this.cabinetCount[a.phylum] ?? 0; if (n >= 3) return; this.cabinetCount[a.phylum] = n + 1;
    const m = buildModel(a.model).group; const box = new THREE.Box3().setFromObject(m); const s = box.getSize(new THREE.Vector3());
    m.scale.setScalar(0.42 / Math.max(s.x, s.y, s.z, 0.01)); this.world.addToCabinet(a.phylum, m, n);
  }
  refreshTree() { for (const p of phyla) this.world.tree.set(p.id, S.gold.includes(p.id) ? 'gold' : S.medals.includes(p.id) ? 'lit' : 'off'); }

  // ---------- เริ่มเกม ----------
  boot() {
    hud.show(false);
    const save = loadSave();
    openStart({
      hasSave: !!save && save.started && save.phase !== 'summary', room: urlRoom,
      onStart: p => {
        clearSave(); setState(newState()); Object.assign(S.player, p);
        closeScreen('start');
        openIntro(() => this.begin(true));
      },
      onContinue: () => { setState(save!); closeScreen('start'); this.begin(false); },
    });
    this.loop();
  }
  begin(fresh: boolean) {
    this.build(S.player.look);
    hud.show(true); this.playing = true;
    if (fresh) { S.started = true; this.setPhase('tutorial', true); }
    else { this.enterPhaseWorld(S.phase); hud.zeo('ยินดีต้อนรับกลับมา! เล่นต่อจากเดิมได้เลย'); }
    if (urlWait && fresh) { this.waitingTeacher = true; this.paused = true; modal('<h2>⏳ รอครูกดเริ่มพร้อมกัน</h2><p>เกมจะเริ่มเมื่อครูกดปุ่ม "เริ่มพร้อมกัน"</p>', [{ label: 'เริ่มเองเลย', cls: 'ghost', onClick: () => { this.waitingTeacher = false; this.paused = false; } }]); }
    this.updateBoard();
  }

  // ---------- เฟส ----------
  setPhase(p: PhaseId, initial = false) {
    S.phase = p; S.phaseLeft = PHASE_TIME(p); this.warned = false;
    if (!initial) sendScore('progress');
    saveGame();
    this.enterPhaseWorld(p, true);
  }
  enterPhaseWorld(p: PhaseId, announce = false) {
    lab.close(); setTimeout(() => this.checkMain(), 50);
    const z = ZONE_OF[p];
    if (p === 'tutorial') {
      if (announce) { this.player.teleport(...ENTRY.base); hud.banner('🏕️ ฐานสถานี', 'ฝึกใช้เครื่องสแกน'); this.tutorial(0); }
      else this.player.teleport(...ENTRY.base);
    } else if (z) {
      const [x, zz, f] = ENTRY[z]; this.player.teleport(x, zz, f);
      if (announce) { hud.banner(`${z === 'A' ? '🌳' : z === 'B' ? '🏞️' : '🐠'} โซน ${z}: ${ZONE_NAME[z]}`, missions.main.find(m => m.phase === p)!.title); sfx.medal(); }
      hud.zeo(z === 'A' ? 'ป่าชื้นมาก! ฟังเสียงเรดาร์ แล้วลองพลิกขอนไม้ (E) ดูนะ' : z === 'B' ? 'ลุยน้ำได้ ลองพลิกหินใต้น้ำ และส่องกล้องที่ริมบึงนะ' : 'เดินไปสุดท่าเรือแล้วกระโดดลงน้ำ! Space ขึ้น Shift ลง', 7000);
    } else if (p === 'lab1' || p === 'lab2' || p === 'labFinal') {
      const k = LAB_OF[p]!; const tp = TENTS[k].pos; this.player.teleport(tp.x + (k === 'base' ? -5 : 3), tp.z + (k === 'base' ? 0 : 4));
      this.openLab();
    } else if (p === 'boss') {
      this.player.teleport(...ENTRY.base);
      hud.banner('👾 ระบบพิพิธภัณฑ์ล่ม!', 'กู้ป้ายชื่อตู้ด้วยกุญแจจำแนก');
      setTimeout(() => this.openBoss(), announce ? 1800 : 100);
    } else if (p === 'summary') this.finish();
  }
  nextPhase() { const i = ORDER.indexOf(S.phase); if (i < ORDER.length - 1) this.setPhase(ORDER[i + 1]); }

  openLab(tentKey?: string) {
    const p = S.phase; const isLab = p === 'lab1' || p === 'lab2' || p === 'labFinal';
    const final = p === 'labFinal';
    const nextName: Record<string, string> = { lab1: 'ไปโซน B ลำธาร ➜', lab2: 'ไปโซน C แนวปะการัง ➜', labFinal: 'ไปกู้ระบบพิพิธภัณฑ์ 👾 ➜' };
    const title = isLab ? (final ? 'แล็บใหญ่ — จำแนกที่เหลือ + จัดตู้ไฟลัม' : `เต็นท์แล็บสนาม #${p === 'lab1' ? 1 : 2}`) : TENTS[(tentKey ?? 'base') as keyof typeof TENTS].name;
    lab.open({
      title, final, exitLabel: isLab ? nextName[p] : p === 'tutorial' && S.tutorialStep >= 3 ? 'เริ่มสำรวจป่า ➜' : 'ออกสำรวจต่อ ➜',
      timeLeft: () => (isLab || p === 'tutorial' || ZONE_OF[p]) ? S.phaseLeft : null,
      onExit: () => {
        if (isLab) {
          if (final) { const miss = phyla.filter(x => !x.bonus && classifiedCount(x.id) < minFor(x.id)); if (miss.length && S.phaseLeft > 5) { modal(`<h3>ยังขาดบางไฟลัม</h3><p>${miss.map(m => m.icon + ' ' + m.th).join(', ')}<br>ใช้ตัวอย่างสำรองในถาดได้นะ จะไป Boss เลยไหม?</p>`, [{ label: 'กลับไปจำแนก', onClick: () => this.openLab() }, { label: 'ไป Boss เลย', cls: 'ghost', onClick: () => this.nextPhase() }]); return; } }
          this.nextPhase();
        } else if (p === 'tutorial' && S.tutorialStep >= 3) this.nextPhase();
        else this.maybeEndZone();
      },
    });
    if (p === 'tutorial' && S.tutorialStep < 3) { if (S.scanned['A9']) { S.tutorialStep = 2; lab.say('กดที่กบในถาด แล้วตอบคำถามกุญแจทีละข้อนะ'); } else lab.say('ยังไม่มีตัวอย่างเลย ออกไปสแกนกบที่บ่อหน้าฐานก่อนนะ (กด E ค้าง)'); }
  }
  openBoss() { if (boss.isOpen || S.boss.done) { if (S.boss.done) this.setPhase('summary'); return; } boss.open(() => S.phaseLeft, () => { this.checkMain(); this.setPhase('summary'); }); }

  /** ออกจากแล็บระหว่างโซน: ถ้าภารกิจโซนครบแล้ว ถามว่าจะไปโซนต่อไปไหม */
  maybeEndZone() {
    const p = S.phase; const z = ZONE_OF[p]; if (!z) return;
    const m = missions.main.find(x => x.phase === p)!;
    if (zoneCollected(z) >= (m.count ?? 0) && unclassified().filter(a => a.zone === z).length === 0) {
      modal(`<h3>✅ ${m.title} สำเร็จ!</h3><p>จะไปต่อเลย หรืออยู่หาสัตว์เพิ่มในโซนนี้?</p>`, [{ label: 'ไปต่อ ➜', onClick: () => this.setPhase(p === 'zoneA' ? 'zoneB' : p === 'zoneB' ? 'zoneC' : 'labFinal') }, { label: 'อยู่หาต่อ', cls: 'ghost' }]);
    }
  }

  tutorial(step: number) {
    S.tutorialStep = Math.max(S.tutorialStep, step);
    if (step === 0) hud.zeo('สวัสดี! ฉันซีโอ เดินด้วย WASD ไปหากบที่บ่อหน้าฐานกัน', 8000);
  }

  // ---------- ภารกิจหลัก ----------
  missionText(): [string, string] {
    const p = S.phase; const m = missions.main.find(x => x.phase === p || (p === 'lab1' && x.id === 'M1') || (p === 'lab2' && x.id === 'M2'));
    if (p === 'tutorial') {
      const s = S.tutorialStep; return ['ฝึกใช้เครื่องสแกน', s < 1 ? 'สแกนกบที่บ่อหน้าฐาน (กด E ค้าง)' : s < 3 ? 'นำไปจำแนกที่ 🧪 แล็บใหญ่' : 'พร้อมแล้ว! ไปป่าดิบชื้น (ทิศเหนือ)'];
    }
    const z = ZONE_OF[p];
    if (z && m) { const mic = m.micro ? ` • จุลภาค ${Math.min(zoneMicro(z), m.micro)}/${m.micro}` : ''; return [m.title, `เก็บแล้ว ${zoneCollected(z)}/${m.count}${mic} • รอจำแนก ${unclassified().length}`]; }
    if (p === 'lab1' || p === 'lab2') return [m?.title ?? 'จำแนก', `จำแนกตัวอย่างในถาด (${unclassified().length} ตัว)`];
    if (p === 'labFinal') { const ok = phyla.filter(x => !x.bonus && classifiedCount(x.id) >= minFor(x.id)).length; return ['ต้นไม้แห่งชีวิตต้องครบ', `ไฟลัมครบขั้นต่ำ ${ok}/${phyla.filter(x => !x.bonus).length}`]; }
    if (p === 'boss') return ['กู้ระบบพิพิธภัณฑ์', `ตู้ ${S.boss.items.length}/${S.boss.order.length}`];
    return ['', ''];
  }
  checkMain() {
    const [t, pr] = this.missionText(); hud.mission(t, pr);
    if (S.phase === 'tutorial') {
      if (S.tutorialStep < 1 && S.scanned['A9']) { S.tutorialStep = 1; hud.zeo('เยี่ยม! ได้ตัวอย่างแล้ว ไปที่ 🧪 แล็บใหญ่ (เต็นท์แดง) แล้วกด E', 7000); }
      if (S.tutorialStep < 3 && S.classified['A9']) { S.tutorialStep = 3; if (!S.completedMain.includes('M0')) { S.completedMain.push('M0'); } lab.say('เก่งมาก! กดปุ่ม "เริ่มสำรวจป่า" ด้านบนได้เลย'); this.relabelExit('เริ่มสำรวจป่า ➜'); }
    }
    const z = ZONE_OF[S.phase];
    if (z) {
      const m = missions.main.find(x => x.phase === S.phase)!;
      if (zoneCollected(z) >= (m.count ?? 0) && (!m.micro || zoneMicro(z) >= m.micro) && !this.tutorialSaid.has('done' + z)) {
        this.tutorialSaid.add('done' + z); hud.zeo('เก็บครบเป้าแล้ว! ไปเต็นท์แล็บเพื่อจำแนกได้เลย (ลูกศรสีเหลือง)', 7000);
      }
    }
  }
  relabelExit(t: string) { const b = document.querySelector('#lab .exit'); if (b) b.textContent = t; }

  objective(): THREE.Vector3 | null {
    const p = S.phase;
    if (p === 'tutorial') return S.tutorialStep < 1 ? new THREE.Vector3(-7, 0, -13) : S.tutorialStep < 3 ? TENTS.base.pos : new THREE.Vector3(0, 0, -50);
    const z = ZONE_OF[p];
    if (!z) return null;
    const m = missions.main.find(x => x.phase === p)!;
    const tent = z === 'C' ? TENTS.base.pos : TENTS[z].pos;
    if (zoneCollected(z) >= (m.count ?? 0) || S.phaseLeft < 60) return tent;
    // ชี้ไปยังสัตว์ที่ยังไม่สแกนตัวที่ใกล้ที่สุดในโซน (เฉพาะถ้าไกล) ไม่งั้นชี้กลางโซน
    if (zoneAt(this.player.pos.x, this.player.pos.z) !== z) return new THREE.Vector3(...([{ A: [0, 0, -95], B: [-95, 0, 0], C: [100, 0, 0] }[z]][0] as [number, number, number]));
    return null;
  }

  // ---------- เกมลูป ----------
  loop = () => {
    requestAnimationFrame(this.loop);
    this.frame(Math.min(0.05, this.clock.getDelta()));
  };
  /** หนึ่งเฟรมของเกม (แยกออกมาเพื่อให้ทดสอบอัตโนมัติเรียกได้) */
  frame(dt: number) {
    if (!this.playing) return;
    this.t += dt; TIME.value = this.t;
    const overlay = anyScreen();
    this.input.enabled = !overlay;
    this.handleKeys(overlay);
    if (!this.paused) this.tick(dt, overlay);
    // คำสั่งครู: ต้องเช็กแม้ตอนหยุดเกม (ไม่งั้นรอ "เริ่มพร้อมกัน"/"เล่นต่อ" ไม่มีวันมาถึง)
    if (this.t - this.lastPoll > 12 && S.player.room) { this.lastPoll = this.t; this.poll(); }
    this.render(dt);
    this.input.endFrame();
    // ตรวจ FPS อัตโนมัติ: ถ้าต่ำมากให้ลดคุณภาพ
    const now = performance.now(); if (!this.fpsAcc) this.fpsAcc = now; this.fpsN++;
    if (now - this.fpsAcc > 5000) { const fps = this.fpsN * 1000 / (now - this.fpsAcc); this.fpsAcc = now; this.fpsN = 0; if (fps < 28 && fps > 8 && !this.lowAuto && !document.hidden) { this.lowAuto = true; this.renderer.setPixelRatio(1); this.renderer.shadowMap.enabled = false; this.world.sun.castShadow = false; this.resize(); } }
  }

  handleKeys(overlay: boolean) {
    const i = this.input;
    const hit = (c: string) => i.pressed.has(c);
    if (hit('Escape')) {
      if (document.getElementById('book')) { (document.querySelector('#book .x') as HTMLElement).click(); }
      else if (document.getElementById('quests')) { (document.querySelector('#quests .x') as HTMLElement).click(); }
      else if (!overlay) openMenu({ paused: this.paused, onClose: () => { }, onBase: () => this.goBase(), onTeacher: () => this.teacherLocal() });
    }
    if (hit('Tab')) { if (document.getElementById('book')) (document.querySelector('#book .x') as HTMLElement).click(); else if (!overlay) { sfx.page(); openFieldBook(() => { }); } }
    if (hit('KeyQ')) { if (document.getElementById('quests')) (document.querySelector('#quests .x') as HTMLElement).click(); else if (!overlay) { const [a, b] = this.missionText(); openQuests(this.zone, a, b, () => { }); } }
    if (overlay) return;
    if (hit('KeyB')) this.goBase();
    if (hit('KeyF')) { this.flashlight = !this.flashlight; sfx.click(); hud.toast(this.flashlight ? '🔦 เปิดไฟฉาย' : '🔦 ปิดไฟฉาย'); }
    if (i.down('ControlLeft') && i.down('ShiftLeft') && hit('KeyT')) this.teacherLocal();
  }
  goBase() {
    if (S.phase === 'boss' || S.phase === 'summary') return;
    this.player.teleport(...ENTRY.base); sfx.bubble(); hud.zeo('กลับฐานแล้ว! กด E ที่เต็นท์แดงเพื่อเข้าแล็บใหญ่');
  }
  teacherLocal() {
    this.paused = true;
    openTeacherLocal({ paused: false, onPause: () => { this.paused = true; modal('<h2>⏸ ครูหยุดเกมชั่วคราว</h2>', [{ label: 'เล่นต่อ', onClick: () => (this.paused = false) }]); }, onSkipBoss: () => this.skipToBoss(), onClose: () => { if (!document.getElementById('modal')) this.paused = false; } });
  }
  skipToBoss() { if (S.boss.done) return; lab.close(); this.paused = false; this.setPhase('boss'); }

  tick(dt: number, overlay: boolean) {
    S.elapsed += dt;
    // จับเวลาเฟส
    if (S.phase !== 'summary') {
      S.phaseLeft -= dt;
      const z = ZONE_OF[S.phase];
      if (z && S.phaseLeft < 60 && !this.warned) { this.warned = true; sfx.warn(); hud.zeo('เหลือ 1 นาที! ไปเต็นท์แล็บกันเถอะ (ตามลูกศร)', 7000); }
      if (S.phaseLeft <= 0) {
        S.phaseLeft = 0;
        if (z) { hud.banner('⏱️ หมดเวลาโซน!', 'วาร์ปไปแล็บ (ของที่เก็บไม่หาย)'); this.setPhase(S.phase === 'zoneA' ? 'lab1' : S.phase === 'zoneB' ? 'lab2' : 'labFinal'); }
        else if (S.phase === 'boss') boss.timeout();
        else if (S.phase === 'tutorial') { if (!lab.isOpen) { hud.zeo('ได้เวลาออกสำรวจแล้ว!'); this.setPhase('zoneA'); } }
        else if (lab.isOpen || ['lab1', 'lab2', 'labFinal'].includes(S.phase)) { lab.close(); this.nextPhase(); }
      }
    }
    lab.tick(); boss.tick();
    const tsec = Math.max(0, S.phaseLeft);
    hud.timer(S.phase === 'summary' ? null : tsec, this.paused);
    if (S.phase === 'summary') return;

    // ฝน (โซน A ตามเวลา)
    const r = config.rain; const pt = PHASE_TIME('zoneA') - S.phaseLeft;
    const wasRain = this.raining;
    this.raining = S.phase === 'zoneA' && pt > r.firstAt && ((pt - r.firstAt) % r.every) < r.duration;
    const inA = zoneAt(this.player.pos.x, this.player.pos.z) === 'A';
    if (this.raining !== wasRain) { setRain(this.raining && inA); if (this.raining) hud.zeo('ฝนตกแล้ว! ไส้เดือนกับหนอนหัวค้อนชอบออกมาตอนนี้นะ', 7000); }
    this.rain.update(dt, this.player.pos, this.raining && inA);

    // ผู้เล่น
    const ventNear = VENTS.some(v => v.distanceTo(this.player.pos) < 3);
    this.player.frozen = overlay;
    this.player.update(dt, this.input, ventNear);
    if (ventNear && this.player.underwater && Math.random() < dt * 2) sfx.bubble();
    // โซน
    const zn = zoneAt(this.player.pos.x, this.player.pos.z);
    if (zn !== 'path' && zn !== this.zone) { this.zone = zn; hud.zone(ZONE_NAME[zn]); }
    if (S.phase === 'tutorial' && S.tutorialStep >= 3 && zn === 'A') this.setPhase('zoneA');
    hud.air(this.player.swimming ? this.player.air / this.player.airMax : null);
    // สัตว์
    const ctx = { raining: this.raining, light: this.flashlight };
    for (const c of this.creatures) c.update(this.t, dt, this.player.pos, this.player.speed, ctx, !overlay);
    this.zeo.update(this.t, dt, this.player.pos, this.player.face, !!this.scanTarget);
    this.world.update(this.t, dt, this.player.pos);
    this.updateInteract(dt, overlay);
    this.updateArrow();
    this.drawRadar();
    // บันทึก + คำสั่งครู
    if (this.t - this.lastSave > 10) { this.lastSave = this.t; saveGame(); }
  }

  async poll() {
    const c = await pollControl(S.player.room); if (!c || c.at <= this.lastCtl) return;
    const fresh = this.lastCtl !== 0 || this.waitingTeacher; this.lastCtl = c.at;
    if (!fresh && Date.now() - c.at > 60000) return; // คำสั่งเก่า
    if (c.cmd === 'start' && this.waitingTeacher && Date.now() - c.at < 600000) { /* ไม่รับคำสั่งเริ่มเก่าจากคาบก่อน */ this.waitingTeacher = false; this.paused = false; closeScreen('modal'); hud.banner('🚀 เริ่มภารกิจ!', 'ครูกดเริ่มพร้อมกันแล้ว'); }
    if (c.cmd === 'pause') { this.paused = true; modal('<h2>⏸ ครูหยุดเกมชั่วคราว</h2><p>รอสักครู่นะ</p>', []); }
    if (c.cmd === 'resume') { this.paused = false; closeScreen('modal'); }
    if (c.cmd === 'boss') this.skipToBoss();
  }

  /** เล็งสแกน / ใช้ของ */
  updateInteract(dt: number, overlay: boolean) {
    const ctx = { raining: this.raining, light: this.flashlight };
    const p = this.player.pos;
    const range = this.player.swimming ? 6 : 5;
    let best: Creature | null = null, bs = 1e9;
    const fx = -Math.sin(this.player.camYaw), fz = -Math.cos(this.player.camYaw);
    for (const c of this.creatures) {
      if (c.scanned || !c.root.visible) continue;
      const d = c.pos.distanceTo(p); if (d > range) continue;
      if (!c.available(this.t, ctx)) continue;
      const dx = c.pos.x - p.x, dz = c.pos.z - p.z; const dot = (dx * fx + dz * fz) / (Math.hypot(dx, dz) + 0.01);
      const score = d * (1.6 - dot); if (score < bs) { bs = score; best = c; }
    }
    // สัตว์ที่ต้องใช้ไฟฉาย / ถูกปิดอยู่: ให้คำใบ้
    if (!best) {
      const dark = this.creatures.find(c => !c.scanned && c.a.needsLight && !this.flashlight && c.pos.distanceTo(p) < 7);
      if (dark && !this.tutorialSaid.has('dark')) { this.tutorialSaid.add('dark'); hud.zeo('มืดมาก! มีอะไรซ่อนในโพรง ลองกด F เปิดไฟฉายสิ'); }
      const fled = this.creatures.find(c => !c.scanned && this.t < c.fledUntil && c.home.distanceTo(p) < 8);
      if (fled && !this.tutorialSaid.has('fled' + fled.a.id)) { this.tutorialSaid.add('fled' + fled.a.id); hud.zeo('มันตกใจหนีไปแล้ว! รอ 10 วิ แล้วย่อตัว (C) ค่อยๆ เข้าไปนะ'); }
    }
    if (best !== this.scanTarget) { this.scanT = 0; this.scanTarget = best; }
    this.scanRing.visible = false;
    if (best && !overlay) {
      if (this.input.down('KeyE')) {
        this.scanT += dt; if (Math.floor(this.scanT * 6) !== Math.floor((this.scanT - dt) * 6)) sfx.scanTick(this.scanT / 2);
        this.scanRing.visible = true; const sz = best.model.size;
        this.scanRing.position.set(best.pos.x, best.pos.y + (Math.sin(this.t * 6) * 0.5 + 0.5) * sz * 1.2, best.pos.z); this.scanRing.scale.setScalar(Math.max(0.5, sz * 0.9));
        hud.prompt('กำลังสแกน... ค้างไว้', Math.min(1, this.scanT / 2));
        if (this.scanT >= 2) this.completeScan(best);
      } else { this.scanT = 0; hud.prompt('กด E ค้าง สแกน'); }
      return;
    }
    this.scanT = 0;
    if (overlay) { hud.prompt(null); return; }
    // ของที่กดได้: ขอนไม้/หิน, เต็นท์, จุดส่องกล้อง, NPC, บันได
    const cover = this.creatures.find(c => c.covered && c.cover && c.cover.position.distanceTo(p) < 2.6);
    if (cover) { hud.prompt(cover.a.cover === 'log' ? 'กด E พลิกขอนไม้' : 'กด E พลิกหิน'); if (this.input.hit('KeyE')) { cover.flipCover(); hud.zeo('มีอะไรซ่อนอยู่ข้างใต้ด้วย!'); } return; }
    let it = null as null | typeof this.world.interactables[number], id = 1e9;
    for (const x of this.world.interactables) { if (x.kind === 'vent' || x.kind === 'cabinet') continue; const d = Math.hypot(x.pos.x - p.x, x.pos.z - p.z); if (d < (x.radius ?? 3) && d < id && Math.abs(p.y - heightAt(x.pos.x, x.pos.z)) < 3) { id = d; it = x; } }
    if (!it) { hud.prompt(null); return; }
    hud.prompt(`กด E ${it.label}`);
    if (!this.input.hit('KeyE')) return;
    sfx.click();
    switch (it.kind) {
      case 'tent': this.enterTent(it.data); break;
      case 'station': openMicroscope(it.data, a => { this.onScanned(a.id, false); }, () => { }); break;
      case 'npc': hud.zeo(`${it.data === 'lin' ? 'ดร.ลิน' : it.data === 'pian' ? 'ป้าเพียร' : 'พี่ช่างภาพ'}: ${npcLine(it.data)}`, 6000); break;
      case 'ladder': this.player.teleport(FIG.x, FIG.z + 2, Math.PI, groundAt(FIG.x, FIG.z, 50)); hud.zeo('ปีนขึ้นมาบนยอดไทรแล้ว! มองหานกดูสิ'); break;
      case 'board': this.showBoard(); break;
    }
  }
  enterTent(k: string) {
    const p = S.phase;
    if (p === 'tutorial' && k !== 'base') { hud.zeo('ตอนนี้ไปที่แล็บใหญ่ (เต็นท์แดง) ที่ฐานก่อนนะ'); return; }
    const z = ZONE_OF[p];
    if (z && unclassified().length) {
      const m = missions.main.find(x => x.phase === p)!;
      if (zoneCollected(z) >= (m.count ?? 0)) { this.setPhase(p === 'zoneA' ? 'lab1' : p === 'zoneB' ? 'lab2' : 'labFinal'); return; }
    }
    this.openLab(k);
  }

  completeScan(c: Creature) {
    this.scanT = 0; this.scanTarget = null; c.scanned = true;
    const careful = SKITTISH.has(c.a.behavior ?? '') && this.t - c.lastDisturb > 20;
    this.onScanned(c.a.id, careful);
    if (this.player.underwater) { this.diveScans++; if (this.diveScans >= 4) unlock('breath'); }
  }
  onScanned(id: string, careful: boolean) {
    const a = animalById[id];
    if (!recordScan(a, { rain: this.raining, careful })) return;
    sfx.scanDone(); hud.prompt(null);
    hud.banner('📸 ได้ตัวอย่าง!', displayName(a));
    if (a.fakeName) hud.zeo(`"${a.fakeName}" ชื่อนี้น่าสงสัยนะ ไปพิสูจน์ที่แล็บกัน!`);
    else if (isMicro(a)) hud.zeo(`ได้ ${a.th} แล้ว! ตัวจริงเล็กมาก (ขยาย ${a.mag} เท่า)`);
    const cr = this.creatures.find(x => x.a.id === id); if (cr) cr.scanned = true;
    this.checkMain(); saveGame();
  }

  updateArrow() {
    const tgt = this.objective(); const p = this.player.pos;
    if (!tgt || tgt.distanceTo(new THREE.Vector3(p.x, tgt.y, p.z)) < 5) { this.arrow.visible = false; return; }
    this.arrow.visible = true;
    const a = Math.atan2(tgt.x - p.x, tgt.z - p.z);
    this.arrow.position.set(p.x + Math.sin(a) * 1.6, p.y + 0.15 + Math.sin(this.t * 4) * 0.05, p.z + Math.cos(a) * 1.6);
    this.arrow.rotation.set(0, a, 0);
  }

  /** เรดาร์ของซีโอ: จุดเหลือง = สัตว์ที่ยังไม่สแกนในรัศมี 25 ม. */
  drawRadar() {
    const c = this.radar, W = 180, R = 80, p = this.player.pos; const yaw = this.player.camYaw;
    c.clearRect(0, 0, W, W);
    c.fillStyle = 'rgba(10,40,40,0.65)'; c.beginPath(); c.arc(90, 90, R + 6, 0, 7); c.fill();
    c.strokeStyle = 'rgba(80,240,240,0.4)'; c.lineWidth = 1; for (const r of [R / 3, R * 2 / 3, R]) { c.beginPath(); c.arc(90, 90, r, 0, 7); c.stroke(); }
    const sweep = (this.t * 2) % (Math.PI * 2);
    c.fillStyle = 'rgba(80,240,240,0.15)'; c.beginPath(); c.moveTo(90, 90); c.arc(90, 90, R, sweep - 0.5, sweep); c.fill();
    const plot = (x: number, z: number, color: string, size: number) => {
      const dx = x - p.x, dz = z - p.z; const d = Math.hypot(dx, dz); if (d > 25) return;
      const ang = Math.atan2(dx, dz) - yaw - Math.PI; const rr = d / 25 * R;
      c.fillStyle = color; c.beginPath(); c.arc(90 - Math.sin(ang) * rr, 90 + Math.cos(ang) * rr, size, 0, 7); c.fill();
    };
    const ctx = { raining: this.raining, light: true };
    for (const cr of this.creatures) if (!cr.scanned && cr.visibleNow(ctx)) plot(cr.home.x, cr.home.z, '#FFD54A', 4.5);
    for (const [k, st] of Object.entries(STATIONS)) if (animals.some(a => a.station === k && !S.scanned[a.id])) plot(st.pos.x, st.pos.z, '#7FE0FF', 5);
    for (const t of Object.values(TENTS)) plot(t.pos.x, t.pos.z, '#7CFF8A', 5);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(90, 82); c.lineTo(84, 96); c.lineTo(96, 96); c.fill();
  }

  render(dt: number) {
    if (!this.player) return;
    this.player.updateCamera(this.camera, dt);
    // ใต้น้ำ: หมอกฟ้า
    const under = this.camera.position.y < -0.1 && this.camera.position.x > 54;
    const fog = this.scene.fog as THREE.Fog;
    if (under) { fog.color.set('#1d6f86'); fog.near = 1; fog.far = 34; this.renderer.setClearColor('#1d6f86'); this.world.sky.visible = false; }
    else {
      const rainy = this.rain.intensity;
      fog.color.set('#cfe7ef').lerp(new THREE.Color('#8a9aa0'), rainy * 0.7); fog.near = 60 - rainy * 40; fog.far = 230 - rainy * 120; this.world.sky.visible = true;
      this.world.sun.intensity = 2.2 - rainy * 1.3; this.world.hemi.intensity = 1.4 - rainy * 0.5;
    }
    // ไกลกว่าหมอกทึบมองไม่เห็นอยู่แล้ว → ตัดทิ้งด้วยระยะกล้อง (ลดสามเหลี่ยม/draw call)
    const far = Math.round(fog.far + 15);
    if (this.camera.far !== far) { this.camera.far = far; this.camera.updateProjectionMatrix(); }
    document.body.classList.toggle('underwater', under);
    // ไฟฉาย
    this.flash.intensity = this.flashlight ? 60 : 0;
    this.flash.position.copy(this.camera.position); const dir = new THREE.Vector3(); this.camera.getWorldDirection(dir);
    this.flash.target.position.copy(this.camera.position).addScaledVector(dir, 10);
    this.renderer.render(this.scene, this.camera);
  }

  async showBoard() {
    const rows = await leaderboard(S.player.room);
    this.world.drawBoard(config.showLeaderboard ? rows : [], config.showLeaderboard ? `อันดับห้อง ${S.player.room || ''}` : 'ครูซ่อนตารางอันดับ');
    hud.zeo(config.showLeaderboard ? 'กระดานคะแนนอัปเดตแล้ว!' : 'ครูซ่อนตารางอันดับไว้นะ');
  }
  async updateBoard() { if (!this.world) return; const rows = await leaderboard(S.player.room); this.world.drawBoard(config.showLeaderboard ? rows : [], config.showLeaderboard ? `อันดับห้อง ${S.player.room || ''}` : 'ตารางอันดับ'); setTimeout(() => this.updateBoard(), 30000); }

  // ---------- จบเกม ----------
  async finish() {
    lab.close(); hud.show(false); this.paused = true;
    if (stars() === 3) this.player.avatar.setGold();
    // ช่วงจบแบบภาพยนตร์: กล้องบินรอบต้นไม้แห่งชีวิต
    for (const p of phyla) if (classifiedCount(p.id) > 0 && !S.medals.includes(p.id)) this.world.tree.set(p.id, 'lit');
    this.player.teleport(0, 13, Math.PI);
    const sign = document.createElement('div'); sign.className = 'cine'; sign.innerHTML = `<div>🌳 ต้นไม้แห่งชีวิตฟื้นคืนแล้ว!</div><small>ขอบคุณ นักสำรวจ ${S.player.nick}</small>`; document.body.appendChild(sign);
    speak('ต้นไม้แห่งชีวิตฟื้นคืนแล้ว ขอบคุณนักสำรวจ');
    const start = performance.now();
    await new Promise<void>(res => {
      const step = () => {
        const k = (performance.now() - start) / 6000; if (k >= 1) return res();
        const a = k * Math.PI * 1.5; this.camera.position.set(Math.sin(a) * 22, 8 + k * 6, Math.cos(a) * 22); this.camera.lookAt(0, 6, 0);
        TIME.value = this.t += 0.016; this.world.update(this.t, 0.016, new THREE.Vector3()); this.renderer.render(this.scene, this.camera); requestAnimationFrame(step);
      };
      this.playing = false; step();
    });
    sign.remove(); this.playing = true;
    let state = 'กำลังส่ง...';
    const res = await sendScore('final'); state = res === 'ok' ? '✅ ส่งคะแนนให้ครูแล้ว' : res === 'queued' ? '⏳ เน็ตหลุด จะส่งให้อัตโนมัติ' : '💾 บันทึกในเครื่อง (ครูยังไม่ได้ตั้งค่า Google Sheets)';
    S.sentFinal = res !== 'queued'; saveGame();
    const lb = await leaderboard(S.player.room);
    openSummary({
      sendState: state, leaderboard: lb,
      onSend: async () => { setSendState('กำลังส่ง...'); const r = await sendScore('final'); setSendState(r === 'ok' ? '✅ ส่งแล้ว' : r === 'queued' ? '⏳ ยังส่งไม่ได้ จะลองใหม่อัตโนมัติ' : '💾 บันทึกในเครื่อง'); },
      onRestart: () => { clearSave(); location.reload(); },
    });
  }
}
