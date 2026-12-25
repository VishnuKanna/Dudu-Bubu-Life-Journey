// Developer viewer for Dudu and Bubu: /bearview.html?view=a|b|close&expr=chew&w=960&h=540
// a: idle, walk, run.  b: sit, eat, jump.  close: a face close-up pair.  Sets window.done when the frame is drawn.
import * as THREE from 'three';
import { BearRig, BUBU_SPEC, DUDU_SPEC, Expression, PoseMode } from '../src/game/characters';

const q = new URLSearchParams(location.search);
const W = Number(q.get('w') ?? 960);
const H = Number(q.get('h') ?? 540);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x4d6885);
scene.fog = new THREE.Fog(0x4d6885, 18, 60);
scene.add(new THREE.HemisphereLight(0xaab8ff, 0x3d3550, 1.0));
const sun = new THREE.DirectionalLight(0xffe2c0, 1.7);
sun.position.set(3, 8, 6);
sun.castShadow = true;
sun.shadow.camera.left = -8;
sun.shadow.camera.right = 8;
sun.shadow.camera.top = 6;
sun.shadow.camera.bottom = -6;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x746784, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const view = q.get('view') ?? 'a';
const expr = (q.get('expr') ?? '') as Expression | '';
interface Slot {
  ex?: string;
  jf?: number;
  mode: PoseMode;
  speed: number;
  run: boolean;
  jump: boolean;
  seat: boolean;
}
const SLOTS: Record<string, Slot[]> = {
  a: [
    { mode: 'idle', speed: 0, run: false, jump: false, seat: false },
    { mode: 'idle', speed: 1.7, run: false, jump: false, seat: false },
    { mode: 'idle', speed: 3.6, run: true, jump: false, seat: false },
  ],
  b: [
    { mode: 'sitChair', speed: 0, run: false, jump: false, seat: true },
    { mode: 'eat', speed: 0, run: false, jump: false, seat: true },
    { mode: 'idle', speed: 0, run: false, jump: true, seat: false },
  ],
  close: [{ mode: 'idle', speed: 0, run: false, jump: false, seat: false }],
};
// custom: s=mode:speed:run:expr:jumpAfterFrames;...   e.g. s=idle:0:0:chew;kissLean:0:0:kiss
const custom = q.get('s');
if (custom) {
  SLOTS.custom = custom.split(';').map((part) => {
    const [mode = 'idle', speed = '0', run = '0', ex = '', jf = ''] = part.split(':');
    return { mode: mode as PoseMode, speed: Number(speed), run: run === '1', jump: jf !== '', seat: mode.startsWith('sit') || mode === 'eat', ex, jf: jf === '' ? 0 : Number(jf) } as Slot;
  });
}
const slots = SLOTS[view] ?? SLOTS.a ?? [];
const rigs: BearRig[] = [];
slots.forEach((s, i) => {
  const cx = (i - (slots.length - 1) / 2) * 3.3;
  [DUDU_SPEC, BUBU_SPEC].forEach((spec, k) => {
    const r = new BearRig(spec, k === 0 ? 'Dudu' : 'Bubu');
    r.root.position.set(cx + (k === 0 ? -0.65 : 0.65), 0, 0);
    r.root.rotation.y = view === 'close' ? (k === 0 ? 0.5 : -0.5) : (k === 0 ? 0.25 : -0.25);
    if (s.seat) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.5), new THREE.MeshStandardMaterial({ color: 0x286840 }));
      ch.position.set(r.root.position.x, 0.225, r.root.position.z - 0.12);
      ch.castShadow = true;
      scene.add(ch);
      r.root.position.y = 0.45;
    }
    r.mode = s.mode;
    r.speed = s.speed;
    r.running = s.run;
    if (s.ex) r.setExpression(s.ex as Expression);
    else if (expr) r.setExpression(expr);
    (r as unknown as { __slot: Slot }).__slot = s;
    scene.add(r.root);
    rigs.push(r);
  });
});
// let each pose settle, then freeze mid-stride
for (let f = 0; f < 150; f++) {
  for (const r of rigs) {
    const sl = (r as unknown as { __slot: Slot }).__slot;
    if (sl.jump && f === 100) r.jump();
    if (sl.jump && f < 100 + (sl.jf ?? 0) + 1) r.update(1 / 60);
    else if (!sl.jump) r.update(1 / 60);
  }
}
const closeUp = view === 'close' || view === 'custom' && q.get('cam') === 'close';
const cam = new THREE.PerspectiveCamera(closeUp ? 22 : 38, W / H, 0.1, 100);
if (closeUp) {
  const sp = (slots.length - 1) * 1.6;
  cam.position.set(0, 1.15, 4.2 + sp);
  cam.lookAt(0, 0.95, 0);
} else {
  cam.position.set(0, 1.5, 9.2);
  cam.lookAt(0, 0.8, 0);
}
renderer.render(scene, cam);
(window as unknown as { done: boolean; calls: number }).calls = renderer.info.render.calls;
(window as unknown as { done: boolean }).done = true;
