// Phase 1 look-and-animation checks for BearRig: toon materials, outlines, ground shadow, face states, jump and bounce.
import { JSDOM } from 'jsdom';
import * as THREE from 'three';
import { BearRig, DUDU_SPEC, BUBU_SPEC } from '../src/game/characters';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document });
const realError = console.error;
console.error = (...a: unknown[]) => {
  if (String(a[0]).includes("HTMLCanvasElement's getContext()")) return;
  realError(...a);
};


let fails = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? ' ' + extra : ''}`);
}

for (const [spec, name] of [[DUDU_SPEC, 'Dudu'], [BUBU_SPEC, 'Bubu']] as const) {
  const rig = new BearRig(spec, name);
  let standard = 0;
  let toon = 0;
  let outlines = 0;
  let blob = 0;
  rig.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (m.name === 'outline') outlines++;
    if (m.name === 'blob-shadow') blob++;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mm of mats) {
      if (mm instanceof THREE.MeshStandardMaterial) standard++;
      if (mm instanceof THREE.MeshToonMaterial) toon++;
    }
  });
  check(`${name}: no glossy standard materials`, standard === 0, `(${standard})`);
  check(`${name}: toon materials`, toon > 20, `(${toon})`);
  check(`${name}: outlines on the body`, outlines > 15, `(${outlines})`);
  check(`${name}: one ground shadow`, blob === 1);

  // face states
  for (const e of ['neutral', 'blink', 'content', 'chew', 'kiss'] as const) {
    rig.setExpression(e);
    for (let i = 0; i < 30; i++) rig.update(1 / 60);
    check(`${name}: expression ${e}`, rig.expression === e);
  }

  // blink every 3-5 s: count blinks over 60 s by watching the eye scale
  rig.setExpression('neutral');
  for (let i = 0; i < 90; i++) rig.update(1 / 60);
  const eyes: THREE.Mesh[] = [];
  rig.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.children.length > 0 && m.scale.x > 0.071 && m.scale.x < 0.073 && m.scale.z < 0.05) eyes.push(m);
  });
  const eye = eyes[0];
  let blinks = 0;
  let closed = false;
  const gaps: number[] = [];
  let last = 0;
  for (let i = 0; i < 60 * 60; i++) {
    rig.update(1 / 60);
    if (!eye) break;
    const isClosed = eye.scale.y < 0.072 * 1.25 * 0.5;
    if (isClosed && !closed) {
      blinks++;
      const t = i / 60;
      if (last > 0) gaps.push(t - last);
      last = t;
    }
    closed = isClosed;
  }
  const minGap = Math.min(...gaps);
  const maxGap = Math.max(...gaps);
  check(`${name}: blinks every 3-5 s`, !!eye && blinks >= 10 && blinks <= 22 && minGap > 2.7 && maxGap < 5.4, `(${blinks} blinks, gaps ${minGap.toFixed(2)}-${maxGap.toFixed(2)})`);

  // jump: leaves the ground, squashes and stretches, lands, is back to normal
  rig.setExpression('happy');
  for (let i = 0; i < 60; i++) rig.update(1 / 60);
  const pivot = rig.root.children[0] as THREE.Group;
  let maxY = 0;
  let minSy = 9;
  let maxSy = 0;
  rig.jump();
  let frames = 0;
  while (rig.airborne && frames < 300) {
    rig.update(1 / 60);
    maxY = Math.max(maxY, pivot.position.y);
    minSy = Math.min(minSy, pivot.scale.y);
    maxSy = Math.max(maxSy, pivot.scale.y);
    frames++;
  }
  for (let i = 0; i < 60; i++) rig.update(1 / 60);
  check(`${name}: jump rises`, maxY > 0.4, `(${maxY.toFixed(2)} m)`);
  check(`${name}: jump squashes and stretches`, minSy < 0.9 && maxSy > 1.05, `(${minSy.toFixed(2)}..${maxSy.toFixed(2)})`);
  check(`${name}: jump ends`, !rig.airborne && frames > 30 && frames < 70, `(${frames} frames)`);
  check(`${name}: back on the ground and unsquashed`, Math.abs(pivot.position.y) < 0.05 && Math.abs(pivot.scale.y - 1) < 0.03, `(y ${pivot.position.y.toFixed(3)}, sy ${pivot.scale.y.toFixed(3)})`);

  // volume is roughly kept while squashing
  rig.jump();
  let worst = 0;
  for (let i = 0; i < 60; i++) {
    rig.update(1 / 60);
    const v = pivot.scale.x * pivot.scale.y * pivot.scale.z;
    worst = Math.max(worst, Math.abs(v - 1));
  }
  check(`${name}: squash keeps volume`, worst < 0.03, `(${worst.toFixed(3)})`);

  // bounce
  for (let i = 0; i < 60; i++) rig.update(1 / 60);
  rig.bounce(3);
  let bf = 0;
  while (rig.airborne && bf < 400) {
    rig.update(1 / 60);
    bf++;
  }
  check(`${name}: bounce finishes`, !rig.airborne && bf > 60, `(${bf} frames)`);

  // poses blend: walking after standing does not snap (arm angle changes by < 0.35 rad per frame)
  rig.mode = 'idle';
  rig.speed = 0;
  for (let i = 0; i < 60; i++) rig.update(1 / 60);
  rig.mode = 'locomotion';
  rig.speed = 1.7;
  const arm = pivot.children.find((c) => c instanceof THREE.Group && c.position.x > 0.3 && c.position.y > 0.8) as THREE.Group | undefined;
  let prev = arm ? arm.rotation.x : 0;
  let maxStep = 0;
  for (let i = 0; i < 60; i++) {
    rig.update(1 / 60);
    if (arm) {
      maxStep = Math.max(maxStep, Math.abs(arm.rotation.x - prev));
      prev = arm.rotation.x;
    }
  }
  check(`${name}: idle to walk blends smoothly`, !!arm && maxStep < 0.1, `(max ${maxStep.toFixed(3)} rad/frame)`);
}

if (fails > 0) {
  console.log(`${fails} FAILED`);
  process.exit(1);
}
console.log('rig-style: all ok');
