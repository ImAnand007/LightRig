import * as THREE from 'three';

const black = new THREE.MeshStandardMaterial({ color: 0x27292d, emissive: 0x101116, roughness: 0.72 });
const trim = new THREE.MeshStandardMaterial({ color: 0x70747e, metalness: 0.48, roughness: 0.38, emissive: 0x292d32 });
const rubber = new THREE.MeshBasicMaterial({ color: 0x0c0e10 });
const silver = new THREE.MeshBasicMaterial({ color: 0x535862 });

function part(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function tube(parent, a, b, radius, material) {
  const direction = b.clone().sub(a);
  const mesh = part(parent, new THREE.CylinderGeometry(radius, radius, direction.length(), 12),
    material, ...a.clone().lerp(b, .5).toArray());
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function tripod(group) {
  const v = (x,y,z) => new THREE.Vector3(x,y,z);
  const post = new THREE.Group();
  group.add(post);
  tube(post, v(0,.09,0), v(0,.56,0), .027, black);
  tube(post, v(0,.56,0), v(0,1,0), .018, trim);
  for (const y of [.12, .21, .54, .96]) {
    part(post, new THREE.CylinderGeometry(.042,.042,.045,14), rubber, 0,y,0);
    part(post, new THREE.BoxGeometry(.07,.016,.024), black, .056,y,0);
    part(post, new THREE.CylinderGeometry(.03,.03,.006,14), silver, 0,y+.023,0);
  }
  for (let i=0; i<3; i++) {
    const a = i*2*Math.PI/3 + .4;
    const foot = v(.43*Math.cos(a), .018, .43*Math.sin(a));
    tube(group, v(0,.34,0), foot, .019, black);
    tube(group, v(0,.1,0), foot.clone().lerp(v(0,.34,0),.36), .009, trim);
    part(group, new THREE.SphereGeometry(.032, 10, 8), rubber, ...foot.toArray());
  }
  return post;
}

// The fixture's local +Z is the emitting face. Build the casing from tapered rings.
function housing(head, shape, face, selected) {
  const rim = shape === 'rim';
  const sides = rim ? 32 : shape === 'fill' ? 8 : 4;
  const scale = rim ? .21 : sides === 8 ? .49 : .69;
  const height = sides === 4 ? 1.25 : 1;
  const ring = (size, z, back, material) => {
    const geometry = new THREE.CylinderGeometry(size*scale, back*scale, Math.abs(z[1]-z[0]),
      sides, 1, false, Math.PI/sides);
    const mesh = part(head,geometry,material,0,0,(z[0]+z[1])/2);
    mesh.rotation.x = Math.PI/2;
    mesh.scale.z = height;
    return mesh;
  };
  ring(1, [-.36,-.055], rim ? .87 : .23, black);
  ring(1.015, [-.055,-.045], 1.015, selected);
  ring(1, [-.045,0], 1, rubber);
  ring(.94, [0,.008], .94, trim);
  ring(.91, [.008,.015], .91, face);
  if (rim) {
    for (let i = 0; i < 4; i++) {
      const flap = new THREE.Group();
      flap.rotation.z = i*Math.PI/2;
      const blade = part(flap, new THREE.BoxGeometry(.32,.01,.16), black, 0,.24,.07);
      blade.rotation.x = -.52;
      head.add(flap);
    }
  } else {
    const edges = new THREE.EdgesGeometry(head.children[0].geometry, 15);
    head.children[0].add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x34363a })));
  }
  part(head, new THREE.BoxGeometry(.21,.2,.24), rubber,0,0,-.44);
  for (let i=0;i<4;i++) part(head,new THREE.BoxGeometry(.22,.213,.01),black,0,0,-.4-.035*i);
  part(head,new THREE.BoxGeometry(.07,.04,.008),silver,0,0,-.565);
  part(head,new THREE.BoxGeometry(.125,.15,.22),black,0,-.14,-.36);
}

function beam(group) {
  const material = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color() }, spread: { value: .6 }, edge: { value: .5 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 coords;
      void main() {
        coords = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float spread;
      uniform float edge;
      varying vec2 coords;
      void main() {
        float t = coords.y;
        float width = .11 + t * spread;
        float fade = 1. - smoothstep(width*(.93-edge*.45),width*1.18,abs(coords.x-.5));
        gl_FragColor = vec4(tint, fade * pow(1. - t, 2.) * smoothstep(0.,.045,t));
      }
    `,
  });
  const mesh = part(group,new THREE.PlaneGeometry(1,1),material);
  mesh.renderOrder = 2;
  return mesh;
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64,64,0,64,64,64);
  for (const [pos,alpha] of [[0,1],[.18,.58],[.45,.16],[.7,.04],[1,0]]) {
    gradient.addColorStop(pos,`rgba(255,255,255,${alpha})`);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(canvas);
}

let halo;
export class Fixture {
  constructor(id, parent) {
    this.id = id;
    this.root = new THREE.Group();
    this.head = new THREE.Group();
    this.face = new THREE.MeshBasicMaterial();
    this.outline = new THREE.MeshBasicMaterial();
    housing(this.head, id, this.face, this.outline);
    this.root.add(this.head);
    this.stand = new THREE.Group();
    this.root.add(this.stand);
    this.post = tripod(this.stand);
    this.beam = beam(this.root);
    halo ??= glowTexture();
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.glow.scale.setScalar(id === 'rim' ? 1.9 : 2.5);
    this.glow.position.z = .06;
    this.head.add(this.glow);
    this.head.traverse(child => child.userData.fixture = id);
    this.stand.traverse(child => child.userData.fixture = id);
    parent.add(this.root);
  }

  update(p, light, selected) {
    const { position, target } = light;
    this.head.position.copy(position);
    const direction = target.position.clone().sub(position).normalize();
    // Angle the illustrated softbox faces slightly toward the front of the stage.
    const facing = direction.clone();
    if (this.id !== 'rim') {
      const bias = THREE.MathUtils.smoothstep(Math.abs(direction.x), .15, .45);
      facing.z = THREE.MathUtils.lerp(direction.z, Math.max(.48, direction.z), bias);
    }
    this.head.lookAt(position.clone().add(facing));
    this.head.updateMatrixWorld();
    const socket = this.head.localToWorld(new THREE.Vector3(0,-.14,-.35));
    this.stand.position.set(socket.x,0,socket.z);
    this.post.scale.y = Math.max(.1,socket.y);
    const power = p.enabled ? p.intensity / 100 : 0;
    this.outline.color.set(selected ? 0xffac43 : 0x464952);
    this.face.color.copy(light.color).multiplyScalar(power*4).addScalar(.045);
    this.glow.material.color.copy(light.color).multiplyScalar(.26*power);
    this.beam.material.uniforms.tint.value.copy(light.color).multiplyScalar(.145*power);
    this.beam.material.uniforms.spread.value = .55 * Math.tan(THREE.MathUtils.degToRad(p.coneAngle/2));
    this.beam.material.uniforms.edge.value = p.penumbra;
    this.aim = direction;
    this.beam.position.copy(position).lerp(target.position,.48);
    this.beam.scale.set(2.1,p.distance*.96,1);
  }

  faceCamera(camera) {
    const normal = camera.position.clone().sub(this.beam.position);
    const across = this.aim.clone().cross(normal).normalize();
    this.beam.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across,this.aim,
      across.clone().cross(this.aim)));
  }
}
