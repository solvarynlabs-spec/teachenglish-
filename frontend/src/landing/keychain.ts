/**
 * Porte-clés 3D de la page d’accueil : cinq breloques « éducatives » suspendues à des chaînes, avec une vraie
 * physique de corps rigides (Rapier). Au repos tout est immobile ; seule la souris les pousse.
 * Chargé à la demande (import dynamique) pour ne pas alourdir le reste du site.
 */
import RAPIER from "@dimforge/rapier3d-compat";
import gsap from "gsap";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import fontJson from "three/examples/fonts/helvetiker_bold.typeface.json";

type Rapier = typeof RAPIER;
type Body = RAPIER.RigidBody;

export type Keychain = { start: () => void; dispose: () => void };

const STEP = 1 / 60;
const GROUP = { none: 0, tags: 1, chain: 2 };
const groups = (membership: number, filter: number) => ((1 << membership) << 16) | (filter === -1 ? 0 : filter);
const bit = (n: number) => 1 << n;

const RING = { x: 0, y: 3.2, r: 0.5 };
const ringPoint = (deg: number) => {
  const a = THREE.MathUtils.degToRad(deg - 90);
  return new THREE.Vector3(RING.x + RING.r * Math.cos(a), RING.y + RING.r * Math.sin(a), 0);
};

/* ---------- Matériaux ---------- */

const steel = () => new THREE.MeshStandardMaterial({ color: "#cfd3da", metalness: 1, roughness: 0.18 });
const linkSteel = () => new THREE.MeshStandardMaterial({ color: "#a9afba", metalness: 1, roughness: 0.2 });
const cobalt = () => new THREE.MeshPhysicalMaterial({ color: "#1f5fbf", roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });

function holoTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 320;
  const g = canvas.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 256, 320);
  ["#ffffff", "#dbe4f3", "#b9cff2", "#eef3fb", "#9fc0f0", "#dbe4f3", "#ffffff"].forEach((c, i, all) => grad.addColorStop(i / (all.length - 1), c));
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 320);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = i % 2 ? "rgba(255,255,255,0.18)" : "rgba(143,160,255,0.18)";
    g.beginPath();
    g.ellipse(Math.random() * 256, Math.random() * 320, 10 + Math.random() * 40, 6 + Math.random() * 24, Math.random() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  // Lignes du cahier
  g.strokeStyle = "rgba(31,95,191,0.45)";
  g.lineWidth = 3;
  for (let y = 70; y < 300; y += 34) {
    g.beginPath();
    g.moveTo(30, y);
    g.lineTo(226, y);
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function loop(y: number, r = 0.075) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.3, 12, 32), steel());
  mesh.rotation.y = Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

/* ---------- Les cinq breloques ---------- */

function notebook(): THREE.Object3D {
  const group = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#e9eeff", roughness: 0.08, transmission: 1, thickness: 0.35, ior: 1.42,
    iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 820], clearcoat: 1, clearcoatRoughness: 0.05,
  });
  group.add(new THREE.Mesh(new RoundedBoxGeometry(0.8, 1.02, 0.15, 5, 0.06), glass));
  const label = new THREE.Mesh(
    new RoundedBoxGeometry(0.58, 0.8, 0.05, 4, 0.03),
    new THREE.MeshPhysicalMaterial({ map: holoTexture(), metalness: 0.45, roughness: 0.18, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [250, 900], clearcoat: 1 })
  );
  group.add(label);
  // Spirale du cahier : anneaux d’acier sur le bord gauche
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 8, 20), steel());
    ring.position.set(-0.4, -0.36 + i * 0.145, 0);
    ring.rotation.y = Math.PI / 2;
    group.add(ring);
  }
  group.add(loop(0.59));
  return group;
}

function bead(r: number) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), cobalt());
}

function globe(): THREE.Object3D {
  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 48, 32),
      new THREE.MeshPhysicalMaterial({ color: "#4a7fd1", roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.6, sheenColor: new THREE.Color("#bcd6ff") })
    )
  );
  const meridian = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.025, 12, 64),
    new THREE.MeshPhysicalMaterial({ color: "#1b2a41", roughness: 0.22, clearcoat: 1 })
  );
  meridian.rotation.y = Math.PI / 2;
  group.add(meridian);
  const equator = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.012, 8, 64), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.4 }));
  equator.rotation.x = Math.PI / 2;
  group.add(equator);
  group.add(loop(0.5));
  return group;
}

function letterE(): THREE.Object3D {
  const group = new THREE.Group();
  const font = new FontLoader().parse(fontJson as never);
  const geometry = new TextGeometry("E", {
    font, size: 0.74, depth: 0.1, curveSegments: 10, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.055, bevelSegments: 8,
  });
  geometry.center();
  group.add(new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ color: "#1f5fbf", roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 })));
  group.add(loop(0.54));
  return group;
}

function pencil(): THREE.Object3D {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.86, 6),
    new THREE.MeshPhysicalMaterial({ color: "#1b2a41", roughness: 0.3, clearcoat: 0.8 })
  );
  body.position.y = 0.05;
  group.add(body);
  const wood = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 6), new THREE.MeshStandardMaterial({ color: "#e8c39a", roughness: 0.7 }));
  wood.position.y = -0.5;
  wood.rotation.x = Math.PI;
  group.add(wood);
  const lead = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.08, 6), new THREE.MeshStandardMaterial({ color: "#2b2f38", roughness: 0.5 }));
  lead.position.y = -0.6;
  lead.rotation.x = Math.PI;
  group.add(lead);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 24), new THREE.MeshStandardMaterial({ color: "#cfd3da", metalness: 1, roughness: 0.2 }));
  ferrule.position.y = 0.53;
  group.add(ferrule);
  const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 24), new THREE.MeshPhysicalMaterial({ color: "#dbe4f3", roughness: 0.5 }));
  eraser.position.y = 0.62;
  group.add(eraser);
  group.add(loop(0.72, 0.07));
  return group;
}

type CharmSpec = {
  model: () => THREE.Object3D;
  theta: number;
  phi: number;
  z: number;
  collider: (R: Rapier) => RAPIER.ColliderDesc;
  density: number;
  offset: number;
  links: number;
  rope: number;
  beads?: boolean;
};

const CHARMS: CharmSpec[] = [
  { model: notebook, theta: -50, phi: -64, z: -0.2, collider: (R) => R.ColliderDesc.cuboid(0.42, 0.52, 0.15), density: 1.4, offset: 0.64, links: 8, rope: 0.06 },
  { model: () => bead(0.085), theta: -18, phi: -16, z: 0.4, collider: (R) => R.ColliderDesc.ball(0.12), density: 30, offset: 0.22, links: 9, rope: 0.135, beads: true },
  { model: globe, theta: 14, phi: 10, z: 0.8, collider: (R) => R.ColliderDesc.cuboid(0.44, 0.44, 0.3), density: 1.4, offset: 0.58, links: 9, rope: 0.06 },
  { model: letterE, theta: 40, phi: 46, z: 0.15, collider: (R) => R.ColliderDesc.cuboid(0.42, 0.48, 0.12), density: 1.4, offset: 0.6, links: 10, rope: 0.06 },
  { model: pencil, theta: 84, phi: 88, z: -0.25, collider: (R) => R.ColliderDesc.cuboid(0.1, 0.72, 0.1), density: 4, offset: 0.78, links: 9, rope: 0.06 },
];

/* ---------- Construction ---------- */

export async function createKeychain(canvas: HTMLCanvasElement, options: { reducedMotion: boolean; onReady: () => void }): Promise<Keychain> {
  await RAPIER.init();
  const R = RAPIER;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor("#e3e9f2", 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 1.05;
  const rim = new THREE.DirectionalLight("#ffffff", 1.6);
  rim.position.set(-29, -14.8, -35);
  rim.target.position.set(0, 2.2, 0);
  scene.add(rim, rim.target);
  const key = new THREE.DirectionalLight("#ffffff", 1.1);
  key.position.set(6, 10, 12);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500);
  const rig = new THREE.Group();
  rig.position.set(0, options.reducedMotion ? 0 : -4, 10);
  rig.add(camera);
  scene.add(rig);

  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  const bodies: Body[] = [];
  const dynamic = (pos: THREE.Vector3) => {
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinearDamping(2.3).setAngularDamping(2.9).setCanSleep(true)
    );
    bodies.push(body);
    return body;
  };

  // Anneau principal (visuel seulement)
  const keyring = new THREE.Mesh(new THREE.TorusGeometry(RING.r, 0.04, 16, 64), steel());
  keyring.position.set(RING.x, RING.y, 0);
  scene.add(keyring);

  type Chain = { links: Body[]; mesh: THREE.InstancedMesh; dirs: THREE.Vector3[]; twist: boolean; beads: boolean };
  const chains: Chain[] = [];
  const charms: { body: Body; mesh: THREE.Object3D; end: Body; start: Body }[] = [];
  const ringMeshes: { body: Body; mesh: THREE.Object3D }[] = [];

  for (const spec of CHARMS) {
    const base = ringPoint(spec.theta);
    const anchor = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(base.x, base.y, base.z));

    const start = dynamic(base);
    world.createCollider(R.ColliderDesc.cuboid(0.0144, 0.12, 0.12).setDensity(5).setCollisionGroups(groups(GROUP.chain, bit(GROUP.tags) | bit(GROUP.chain))), start);
    world.createImpulseJoint(R.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }), anchor, start, true);
    const startMesh = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.0144, 10, 32), steel());
    startMesh.rotation.y = Math.PI / 2;
    const startGroup = new THREE.Group().add(startMesh);
    scene.add(startGroup);
    ringMeshes.push({ body: start, mesh: startGroup });

    const links: Body[] = [];
    for (let i = 0; i < spec.links; i++) {
      const link = dynamic(base.clone().add(new THREE.Vector3(0.5, 0, 0)));
      world.createCollider(R.ColliderDesc.ball(0.1).setDensity(1).setCollisionGroups(groups(GROUP.chain, GROUP.none)), link);
      if (i === 0) world.createImpulseJoint(R.JointData.spherical({ x: 0, y: -0.12, z: 0 }, { x: 0, y: 0, z: 0 }), start, link, true);
      else world.createImpulseJoint(R.JointData.rope(spec.rope, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }), links[i - 1], link, true);
      links.push(link);
    }
    const linkGeometry = spec.beads ? new THREE.SphereGeometry(0.068, 20, 14) : new THREE.TorusGeometry(0.062, 0.02, 10, 24);
    if (!spec.beads) linkGeometry.scale(1, 1.5, 1);
    const mesh = new THREE.InstancedMesh(linkGeometry, spec.beads ? cobalt() : linkSteel(), spec.links);
    scene.add(mesh);
    chains.push({ links, mesh, dirs: links.map(() => new THREE.Vector3(0, -1, 0)), twist: !spec.beads, beads: !!spec.beads });

    const end = dynamic(base);
    world.createCollider(R.ColliderDesc.cuboid(0.0144, 0.08, 0.08).setDensity(5).setCollisionGroups(groups(GROUP.chain, bit(GROUP.tags) | bit(GROUP.chain))), end);
    world.createImpulseJoint(R.JointData.spherical({ x: 0, y: -0.08, z: 0 }, { x: 0, y: 0, z: 0 }), links[links.length - 1], end, true);
    const endMesh = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.0144, 10, 32), steel());
    endMesh.rotation.y = Math.PI / 2;
    const endGroup = new THREE.Group().add(endMesh);
    scene.add(endGroup);
    ringMeshes.push({ body: end, mesh: endGroup });

    const charm = dynamic(new THREE.Vector3(base.x, base.y, spec.z));
    world.createCollider(spec.collider(R).setDensity(spec.density).setCollisionGroups(groups(GROUP.tags, bit(GROUP.tags))), charm);
    world.createImpulseJoint(
      R.JointData.fixed({ x: 0, y: 0, z: 0 }, { w: 1, x: 0, y: 0, z: 0 }, { x: 0, y: spec.offset, z: 0 }, { w: 1, x: 0, y: 0, z: 0 }),
      end, charm, true
    );
    const a = THREE.MathUtils.degToRad(spec.phi - 90);
    charm.addForce({ x: 0.7 * Math.cos(a), y: 0.7 * Math.sin(a), z: spec.z }, true);
    const model = spec.model();
    scene.add(model);
    charms.push({ body: charm, mesh: model, end, start });
  }

  /* ---------- Taille ---------- */

  const resize = () => {
    const rect = canvas.parentElement!.getBoundingClientRect();
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / Math.max(1, rect.height);
    if (camera.aspect >= 0.9) camera.position.set(0, 1.06, -4.4);
    else camera.position.set(0, -0.9, 2.2);
    camera.lookAt(0, 1.9, 0);
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  /* ---------- Souris : champ de poussée ---------- */

  const pointer = new THREE.Vector2();
  let inside = false;
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();
  const onMove = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    inside = event.clientY >= rect.top && event.clientY <= rect.bottom;
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  };
  if (!options.reducedMotion) window.addEventListener("pointermove", onMove);

  const push = (dt: number) => {
    if (!inside || dt > 0.1) return;
    raycaster.setFromCamera(pointer, camera);
    if (!raycaster.ray.intersectPlane(plane, hit)) return;
    for (const { body } of charms) {
      const p = body.translation();
      const dx = p.x - hit.x;
      const dy = p.y - hit.y;
      const dz = p.z - hit.z;
      const d = Math.hypot(dx, dy, dz);
      if (d <= 0 || d > 2) continue;
      const k = (4.4 * (1 - d / 2) ** 2 * dt) / d;
      body.applyImpulse({ x: dx * k, y: dy * k, z: dz * k }, true);
    }
  };

  /* ---------- Orientation des anneaux et breloques ---------- */

  const yawLimit = (body: Body, max: number) => {
    const r = body.rotation();
    const q = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    const yaw = Math.atan2(forward.x, forward.z);
    const limit = THREE.MathUtils.degToRad(max);
    if (Math.abs(yaw) > limit) {
      const back = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.sign(yaw) * limit - yaw);
      q.premultiply(back);
      body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, false);
      const w = body.angvel();
      body.setAngvel({ x: w.x, y: 0, z: w.z }, false);
    }
  };

  const identity = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpP = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const sync = (dt: number) => {
    for (const { body, mesh } of ringMeshes) {
      const t = body.translation();
      const r = body.rotation();
      mesh.position.set(t.x, t.y, t.z);
      mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
    for (const c of charms) {
      yawLimit(c.start, 15);
      yawLimit(c.end, 12);
      yawLimit(c.body, 12);
      if (!c.body.isSleeping()) {
        const r = c.body.rotation();
        tmpQ.set(r.x, r.y, r.z, r.w).slerp(identity, 0.001);
        c.body.setRotation({ x: tmpQ.x, y: tmpQ.y, z: tmpQ.z, w: tmpQ.w }, false);
      }
      const t = c.body.translation();
      const r = c.body.rotation();
      c.mesh.position.set(t.x, t.y, t.z);
      c.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
    for (const chain of chains) {
      chain.links.forEach((link, i) => {
        const t = link.translation();
        tmpP.set(t.x, t.y, t.z);
        const next = chain.links[i + 1] ?? null;
        const prev = chain.links[i - 1] ?? null;
        const target = new THREE.Vector3();
        if (next) {
          const n = next.translation();
          target.set(n.x - t.x, n.y - t.y, n.z - t.z);
        } else if (prev) {
          const p = prev.translation();
          target.set(t.x - p.x, t.y - p.y, t.z - p.z);
        }
        if (target.lengthSq() > 1e-8) chain.dirs[i].lerp(target.normalize(), Math.min(1, 10 * dt)).normalize();
        tmpQ.setFromUnitVectors(up, chain.dirs[i].clone().negate().negate());
        if (chain.twist) {
          const twist = new THREE.Quaternion().setFromAxisAngle(up, THREE.MathUtils.degToRad(i * 16 + (i % 2 ? 90 : 0)));
          tmpQ.multiply(twist);
        }
        matrix.compose(tmpP, tmpQ, new THREE.Vector3(1, 1, 1));
        chain.mesh.setMatrixAt(i, matrix);
      });
      chain.mesh.instanceMatrix.needsUpdate = true;
    }
  };

  /* ---------- Boucle ---------- */

  let intro: gsap.core.Timeline | null = null;
  let alive = true;

  let visible = true;
  const observer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
  observer.observe(canvas);

  let accumulator = 0;
  let last = performance.now();
  let frame = 0;
  let readyDone = false;

  if (options.reducedMotion) {
    for (let i = 0; i < 240; i++) world.step();
  }

  const tick = () => {
    if (!alive) return;
    frame = requestAnimationFrame(tick);
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!visible) return;
    if (!options.reducedMotion) {
      accumulator += dt;
      while (accumulator >= STEP) {
        push(STEP);
        world.step();
        accumulator -= STEP;
      }
    }
    sync(dt);
    camera.lookAt(0, 1.9, 0);
    renderer.render(scene, camera);
    if (!readyDone) {
      readyDone = true;
      options.onReady();
    }
  };
  tick();

  const start = () => {
    if (options.reducedMotion || !alive) return;
    const progress = { p: 0 };
    bodies.forEach((b) => b.setGravityScale(-0.25, true));
    intro = gsap
      .timeline({ defaults: { duration: 1.5, delay: 0.5, ease: "elastic.out(1,1)" } })
      .to(rig.position, { y: 0 }, 0)
      .to(progress, {
        p: 1,
        onUpdate: () => {
          if (!alive) return;
          const scale = progress.p >= 1 ? 1 : -0.25;
          bodies.forEach((b) => b.setGravityScale(scale, true));
        },
        onComplete: () => {
          if (alive) bodies.forEach((b) => b.setGravityScale(1, true));
        },
      }, 0);
  };

  return {
    start,
    dispose: () => {
      if (!alive) return;
      alive = false;
      intro?.kill();
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      renderer.dispose();
      pmrem.dispose();
      world.free();
    },
  };
}
