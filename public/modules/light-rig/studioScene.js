import * as THREE from 'three';
import { OrbitControls } from '../../vendor/controls/OrbitControls.js';
import { GLTFLoader } from '../../vendor/loaders/GLTFLoader.js';
import { AnalyzerPass } from './analyzerPass.js';
import { Fixture } from './fixture.js';
import { lightKeys, limits, placement } from './rig.js';
import { buildSet } from './stageSet.js';
import { angleDelta, appearance, blendAppearance } from './sceneMotion.js';

const CANDELA = 34;
const views = {
  studio: [[2.2, 2.8, 6.7], [-.18, 1.25, -.6]],
  front: [[0, 1.6, 2.6], [0, 1.45, 0]],
  side: [[5.6, 1.9, -.6], [0, 1.25, -.8]],
  top: [[0, 7.6, .4], [0, 0, -.9]],
};

export class StudioScene {
  constructor(canvas, { onSelect, onMove, onCommit, onOrbit }) {
    this.canvas = canvas;
    this.events = { onSelect, onMove, onCommit };
    this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.analyzer = new AnalyzerPass(this.renderer);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a2733);
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    this.camera = new THREE.PerspectiveCamera(38, 1, .05, 60);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: .09, minDistance: 1, maxDistance: 16,
      maxPolarAngle: Math.PI / 2 - .02, autoRotateSpeed: 1.4 });
    this.controls.addEventListener('change', () => this.dirty = true);
    this.controls.addEventListener('start', () => {
      this.flight = null;
      this.activeView = null;
      onOrbit();
    });
    this.mode = 'rgb';
    this.gear = true;
    this.buildStage();
    this.buildLights();
    this.bindPointer();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    this.setView('studio', false);
    this.renderer.setAnimationLoop(now => this.tick(now));
  }

  buildStage() {
    this.subject = new THREE.Group();
    this.floor = buildSet(this.scene, this.subject);
    this.scene.add(this.subject);
    this.ambient = new THREE.HemisphereLight(0xdfe7ff, 0x77706a, 0);
    this.scene.add(this.ambient);
    // The studio always has a surface to light, even when the model is offline.
    this.sphere = new THREE.Mesh(new THREE.SphereGeometry(.36, 64, 40),
      new THREE.MeshStandardMaterial({ color: 0xd5d4d1, roughness: .37 }));
    this.sphere.position.y = 1.26;
    this.sphere.castShadow = this.sphere.receiveShadow = true;
    this.subject.add(this.sphere);
  }

  async loadBust(attempt) {
    const manager = new THREE.LoadingManager();
    this.bustRequest = manager;
    // Three shares pending requests by URL. A retry must be able to overtake a stalled one.
    if (attempt > 1) manager.setURLModifier(url => url + '?retry=' + attempt);
    // Give the mesh neutral maps immediately. Each full-resolution image can then
    // arrive independently, without holding up the mesh or the other textures.
    manager.addHandler(/\.jpg$/i, {
      load: (url, ready) => {
        const pixel = document.createElement('canvas');
        pixel.width = pixel.height = 1;
        const ctx = pixel.getContext('2d');
        ctx.fillStyle = url.includes('_nor_') ? '#8080ff' : url.includes('_diff_') ? '#d5d4d1' : '#ffffff';
        ctx.fillRect(0, 0, 1, 1);
        const texture = new THREE.CanvasTexture(pixel);
        ready(texture);
        const image = new Image();
        image.onload = () => {
          if (this.bustRequest !== manager) return;
          texture.dispose(); // Release the 1px GPU allocation before changing dimensions.
          texture.image = image;
          texture.needsUpdate = true;
          this.dirty = true;
        };
        image.src = manager.resolveURL(url);
      },
    });
    const url = new URL('../../assets/bust/marble_bust_01_2k.gltf', import.meta.url);
    const { scene } = await new GLTFLoader(manager).loadAsync(url.href);
    if (this.bustRequest !== manager) return;
    const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
    if (!Number.isFinite(size.y) || size.y <= 0) throw new Error('Empty bust geometry');
    scene.scale.setScalar(.9 / size.y);
    const box = new THREE.Box3().setFromObject(scene), center = box.getCenter(new THREE.Vector3());
    scene.position.add(new THREE.Vector3(-center.x, .9 - box.min.y, -center.z));
    scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    this.subject.remove(this.sphere);
    this.sphere.geometry.dispose();
    this.sphere.material.dispose();
    this.subject.add(scene);
    this.dirty = true;
  }

  buildLights() {
    this.lights = {};
    this.fixtures = {};
    this.gearGroup = new THREE.Group();
    this.scene.add(this.gearGroup);
    for (const id of lightKeys) {
      const light = new THREE.SpotLight(0xffffff, 0);
      light.castShadow = id !== 'backdrop';
      light.shadow.mapSize.setScalar(1024);
      light.shadow.camera.near = .2;
      light.shadow.camera.far = 14;
      light.shadow.bias = -.0004;
      light.shadow.normalBias = .012;
      light.shadow.radius = 5;
      this.scene.add(light, light.target);
      this.lights[id] = light;
      this.fixtures[id] = new Fixture(id, this.gearGroup);
    }
  }

  update(rig, selected, action) {
    this.rig = rig;
    this.selected = selected;
    if (action === 'selection' && this.blend) return;
    const next = appearance(rig);
    if (action === 'preset' && this.display && !this.reducedMotion.matches) {
      this.blend = { from: this.display, to: next, start: performance.now() };
      return;
    }
    this.blend = null;
    this.applyAppearance(next);
  }

  applyAppearance(state) {
    this.display = state;
    for (const id of lightKeys) {
      const p = state.lights[id], light = this.lights[id], place = placement(id, p);
      light.position.copy(place.position);
      light.target.position.copy(place.target);
      light.target.updateMatrixWorld();
      light.color.copy(p.color);
      light.intensity = p.intensity / 100 * CANDELA;
      light.angle = THREE.MathUtils.degToRad(p.coneAngle / 2);
      light.penumbra = p.penumbra;
      light.decay = p.decay;
      this.fixtures[id].update(p, light, id === this.selected);
    }
    this.ambient.intensity = state.scene.ambient / 100 * 1.6;
    this.floor.roughness = 1 - state.scene.floor / 100 * .8;
    this.subject.rotation.y = THREE.MathUtils.degToRad(state.scene.rotation);
    this.dirty = true;
  }

  setMode(mode) { this.mode = mode; this.dirty = true; }
  setGear(on) { this.gear = on; this.dirty = true; }
  setSpin(on) {
    this.flight = null;
    if (on) this.activeView = null;
    this.controls.autoRotate = on;
    this.dirty = true;
  }

  setView(name, animate = true) {
    this.activeView = name;
    const [position, target] = views[name].map(v => new THREE.Vector3(...v));
    // Step back on narrow screens so the whole set stays in frame.
    const fit = (name === 'front' ? .85 : 1.28) * this.camera.zoom / this.camera.aspect;
    position.sub(target).multiplyScalar(Math.min(2, Math.max(1, fit))).add(target);
    // Discard orbit inertia without jumping ahead of the last visible pose.
    const aim = this.controls.target.clone();
    const eye = this.camera.position.clone();
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = true;
    if (!animate || this.reducedMotion.matches) {
      this.flight = null;
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.update();
      this.dirty = true;
      return;
    }
    this.controls.target.copy(aim);
    this.camera.position.copy(eye);
    const from = new THREE.Spherical().setFromVector3(eye.sub(aim));
    const to = new THREE.Spherical().setFromVector3(position.sub(target));
    this.flight = { start: performance.now(), aim, target, from, to, turn: angleDelta(from.theta, to.theta, 2 * Math.PI) };
  }

  bindPointer() {
    const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
    const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const cast = (e, offset) => {
      const r = this.canvas.getBoundingClientRect();
      pointer.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
      if (offset) pointer.add(offset);
      ray.setFromCamera(pointer, this.camera);
    };
    const hit = e => {
      if (!this.gearGroup.visible) return null;
      cast(e);
      const solid = Object.values(this.fixtures).flatMap(f => [f.head, f.stand]);
      return ray.intersectObjects(solid, true).find(h => h.object.isMesh)?.object.userData.fixture;
    };
    let drag = null;
    // Capture phase: decide between moving a lamp and orbiting before OrbitControls sees the event.
    this.canvas.addEventListener('pointerdown', e => {
      if (e.button || drag) return;
      const id = hit(e);
      if (!id) return;
      this.events.onSelect(id);
      const { position, target } = placement(id, this.rig.lights[id]);
      // Follow the lamp's spot on the floor. A plane at lamp height is edge-on near eye level.
      const foot = position.clone().setY(0).project(this.camera);
      drag = { id, target, y: e.clientY, elevation: this.rig.lights[id].elevation, pointer: e.pointerId,
        offset: new THREE.Vector2(foot.x, foot.y).sub(pointer) };
      this.controls.enabled = false;
      this.canvas.setPointerCapture(e.pointerId);
    }, true);
    this.canvas.addEventListener('pointermove', e => {
      if (!drag) {
        if (e.pointerType === 'mouse' && !e.buttons) this.canvas.style.cursor = hit(e) ? 'move' : '';
        return;
      }
      if (e.pointerId !== drag.pointer) return;
      const p = this.rig.lights[drag.id], fit = (n, [min, max]) => Math.min(max, Math.max(min, n));
      if (e.shiftKey) {
        p.elevation = Math.round(fit(drag.elevation + (drag.y - e.clientY) * .3, limits.elevation));
      } else {
        cast(e, drag.offset);
        const point = ray.ray.intersectPlane(floor, new THREE.Vector3());
        if (!point) return;
        point.sub(drag.target);
        const flat = Math.hypot(point.x, point.z);
        if (flat < .05) return;
        p.azimuth = Math.round(THREE.MathUtils.radToDeg(Math.atan2(point.x, point.z)));
        p.distance = fit(Math.round(flat / Math.cos(THREE.MathUtils.degToRad(p.elevation)) * 20) / 20, limits.distance);
        drag.y = e.clientY;
        drag.elevation = p.elevation;
      }
      drag.moved = true;
      this.events.onMove(drag.id);
    });
    const end = e => {
      if (!drag || e.pointerId !== drag.pointer) return;
      const { moved } = drag;
      drag = null;
      this.controls.enabled = true;
      if (moved) this.events.onCommit();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) this.canvas.addEventListener(type, end);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    const aspectChanged = this.camera.aspect !== w / h;
    this.camera.aspect = w / h;
    // Once the camera reaches the back wall, fit tall screens with the lens.
    this.camera.zoom = Math.min(1, this.camera.aspect / .64);
    this.camera.updateProjectionMatrix();
    if (aspectChanged && this.activeView) this.setView(this.activeView, Boolean(this.flight));
    this.draw();
  }

  tick(now) {
    const dt = Math.min(.05, (now - (this.last ?? now)) / 1000);
    this.last = now;
    if (this.blend) {
      const { start, from, to } = this.blend;
      const k = this.reducedMotion.matches ? 1 : THREE.MathUtils.smootherstep(now - start, 0, 720);
      this.applyAppearance(k === 1 ? to : blendAppearance(from, to, k));
      if (k === 1) this.blend = null;
    }
    const f = this.flight;
    if (f) {
      const k = this.reducedMotion.matches ? 1 : THREE.MathUtils.smootherstep(now - f.start, 0, 900);
      this.controls.target.lerpVectors(f.aim, f.target, k);
      this.camera.position.setFromSphericalCoords(
        THREE.MathUtils.lerp(f.from.radius, f.to.radius, k),
        THREE.MathUtils.lerp(f.from.phi, f.to.phi, k),
        f.from.theta + f.turn * k,
      ).add(this.controls.target);
      if (k === 1) this.flight = null;
      this.dirty = true;
    }
    this.controls.update(dt);
    if (this.dirty) this.draw();
  }

  draw() {
    if (!this.rig) return;
    this.dirty = false;
    // Measurement modes describe the light on the set, so glowing lamps are left out of them.
    this.gearGroup.visible = this.gear && this.mode === 'rgb';
    for (const id of lightKeys) this.fixtures[id].faceCamera(this.camera);
    this.analyzer.render(this.scene, this.camera, this.mode, this.display.scene.exposure);
  }

  // A clean PNG of the current camera, without equipment.
  frame() {
    const gear = this.gear, display = this.display;
    try {
      if (this.blend) this.applyAppearance(this.blend.to);
      this.gear = false;
      this.draw();
      return this.canvas.toDataURL('image/png');
    } finally {
      this.gear = gear;
      if (this.display !== display) this.applyAppearance(display);
      this.draw();
    }
  }
}
