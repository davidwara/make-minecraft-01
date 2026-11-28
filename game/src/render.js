// Everything drawn: a teal gradient sky dome, a warm sun with one soft-shadowed directional light,
// drifting clouds, the face-culled chunk meshes of the quarry, a glowing ember pool, the airborne
// blocks that arc from the pick to the sky island, spark particles, the wisps, and the thin outline
// on the block under the crosshair. Flat-shaded and low-poly throughout, all generated in code.
import { BLOCKS, SKY, ISLAND, WORLD } from './config.js';

const THREE = window.THREE;

const SKY_VERT = `
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const SKY_FRAG = `
uniform vec3 topColor;
uniform vec3 midColor;
uniform vec3 lowColor;
uniform vec3 glowColor;
uniform vec3 sunDir;
varying vec3 vWorld;
void main() {
  vec3 dir = normalize(vWorld);
  float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(lowColor, midColor, smoothstep(0.34, 0.56, h));
  col = mix(col, topColor, smoothstep(0.54, 0.95, h));
  float sun = pow(max(dot(dir, normalize(sunDir)), 0.0), 42.0);
  col += glowColor * (sun * 0.55 + 0.05 * pow(max(dot(dir, normalize(sunDir)), 0.0), 4.0));
  col *= 1.12;
  gl_FragColor = vec4(col, 1.0);
}`;

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(new THREE.Color(SKY.fog), 62, 168);

  const camera = new THREE.PerspectiveCamera(74, 1, 0.1, 420);

  // --- sky dome -------------------------------------------------------------------------------
  const sunDir = new THREE.Vector3(-0.55, 0.62, -0.42).normalize();
  const skyUniforms = {
    topColor: { value: new THREE.Color(SKY.top) },
    midColor: { value: new THREE.Color(SKY.mid) },
    lowColor: { value: new THREE.Color(SKY.low) },
    glowColor: { value: new THREE.Color(SKY.sun) },
    sunDir: { value: sunDir.clone() },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 24, 16),
    new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  sky.name = 'sky';
  scene.add(sky);

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, 18, 14),
    new THREE.MeshBasicMaterial({ color: '#fff6d6', fog: false }),
  );
  sun.position.copy(sunDir).multiplyScalar(190);
  scene.add(sun);
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(9.5, 18, 14),
    new THREE.MeshBasicMaterial({ color: SKY.sun, transparent: true, opacity: 0.22, fog: false, depthWrite: false }),
  );
  sunHalo.position.copy(sun.position);
  scene.add(sunHalo);

  // --- light ----------------------------------------------------------------------------------
  scene.add(new THREE.HemisphereLight(0xe4fff7, 0x5d6b5f, 0.98));
  const key = new THREE.DirectionalLight(0xfff4d8, 1.25);
  key.position.set(32 + 26, 46, 32 - 20);
  key.target.position.set(32, 8, 32);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -48;
  key.shadow.camera.right = 48;
  key.shadow.camera.top = 48;
  key.shadow.camera.bottom = -48;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 160;
  key.shadow.bias = -0.0007;
  key.shadow.radius = 3;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0x9ee7d8, 0.35);
  fill.position.set(-30, 20, -30);
  scene.add(fill);

  // --- clouds ---------------------------------------------------------------------------------
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({ color: SKY.cloud, transparent: true, opacity: 0.42, depthWrite: false, fog: false });
  const cloudBox = new THREE.BoxGeometry(1, 1, 1);
  const cloudDrift = [];
  for (let i = 0; i < 14; i += 1) {
    const puff = new THREE.Group();
    const w = 2.2 + Math.random() * 2.6;
    for (let k = 0; k < 3; k += 1) {
      const m = new THREE.Mesh(cloudBox, cloudMat);
      m.scale.set(w * (0.7 + Math.random() * 0.5), 0.7 + Math.random() * 0.4, 1.4 + Math.random() * 1.2);
      m.position.set((Math.random() - 0.5) * w, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 2);
      puff.add(m);
    }
    puff.position.set(2 + Math.random() * 82, 44 + Math.random() * 16, 2 + Math.random() * 82);
    puff.rotation.y = Math.random() * Math.PI;
    clouds.add(puff);
    cloudDrift.push(0.35 + Math.random() * 0.5);
  }
  scene.add(clouds);

  // --- ground chunks --------------------------------------------------------------------------
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);
  const chunkMeshes = new Map();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });

  // --- the ember pool glow --------------------------------------------------------------------
  const lavaGlow = new THREE.Mesh(
    new THREE.CircleGeometry(WORLD.lavaRadius - 0.6, 28),
    new THREE.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: 0.82, depthWrite: false }),
  );
  lavaGlow.rotation.x = -Math.PI / 2;
  lavaGlow.position.set(32, WORLD.base - WORLD.pitDepth + 3.25, 32);
  scene.add(lavaGlow);
  const lavaLight = new THREE.PointLight(0xff7a30, 2.4, 26, 2);
  lavaLight.position.set(32, WORLD.base - WORLD.pitDepth + 5, 32);
  scene.add(lavaLight);

  // --- island beacon: a soft glow under the sky island so it reads from anywhere -------------
  const beacon = new THREE.Mesh(
    new THREE.RingGeometry(4.2, 5.6, 30),
    new THREE.MeshBasicMaterial({ color: 0xa8f0d8, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }),
  );
  beacon.rotation.x = -Math.PI / 2;
  beacon.position.set(ISLAND.cx, ISLAND.cy - 2.35, ISLAND.cz);
  scene.add(beacon);

  // --- highlight & crack ----------------------------------------------------------------------
  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)),
    new THREE.LineBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.95, depthTest: false }),
  );
  highlight.visible = false;
  highlight.renderOrder = 8;
  scene.add(highlight);

  // --- launches & particles -------------------------------------------------------------------
  const launchGroup = new THREE.Group();
  scene.add(launchGroup);
  const launches = [];
  const falls = [];
  const cubeGeo = new THREE.BoxGeometry(0.86, 0.86, 0.86);
  const launchMats = new Map();
  const pickupGroup = new THREE.Group();
  scene.add(pickupGroup);

  const particles = [];
  const particleGroup = new THREE.Group();
  scene.add(particleGroup);
  const particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const particleMats = new Map();
  for (let i = 0; i < 220; i += 1) {
    const mesh = new THREE.Mesh(particleGeo, particleMat('#ffffff'));
    mesh.visible = false;
    particleGroup.add(mesh);
    particles.push({ mesh, life: 0, max: 1, vel: new THREE.Vector3(), spin: 0 });
  }

  function particleMat(color) {
    if (!particleMats.has(color)) {
      particleMats.set(color, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
    }
    return particleMats.get(color);
  }

  function launchMat(color) {
    if (!launchMats.has(color)) launchMats.set(color, new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(0.35) }));
    return launchMats.get(color);
  }

  // --- wisps ----------------------------------------------------------------------------------
  const wispGroup = new THREE.Group();
  scene.add(wispGroup);
  const wispCore = new THREE.IcosahedronGeometry(0.42, 0);
  const wispShell = new THREE.IcosahedronGeometry(0.66, 0);
  const wispMatCore = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const wispMatShell = new THREE.MeshBasicMaterial({ color: 0xff7a3c, transparent: true, opacity: 0.28, depthWrite: false });

  // ============================================================================================
  function resize(width, height) {
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }

  /** Build every chunk's geometry from the world grid. */
  function buildWorld(world) {
    for (const key of chunkMeshes.keys()) {
      const mesh = chunkMeshes.get(key);
      worldGroup.remove(mesh);
      mesh.geometry.dispose();
      chunkMeshes.delete(key);
    }
    const n = Math.ceil(world.size / WORLD.chunk);
    for (let cx = 0; cx < n; cx += 1) for (let cz = 0; cz < n; cz += 1) rebuildChunk(world, cx, cz);
    world.dirty.clear();
  }

  function rebuildChunk(world, cx, cz) {
    const key = `${cx},${cz}`;
    let mesh = chunkMeshes.get(key);
    const geo = world.chunkGeometry(cx, cz);
    if (!geo.getAttribute('position').count) {
      geo.dispose();
      if (mesh) { worldGroup.remove(mesh); mesh.geometry.dispose(); chunkMeshes.delete(key); }
      return;
    }
    if (!mesh) {
      mesh = new THREE.Mesh(geo, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      chunkMeshes.set(key, mesh);
      worldGroup.add(mesh);
    } else {
      mesh.geometry.dispose();
      mesh.geometry = geo;
    }
  }

  /** Rebuild only what the last edit touched. */
  function flushDirty(world) {
    if (!world.dirty.size) return;
    for (const key of world.dirty) {
      const [cx, cz] = key.split(',').map(Number);
      rebuildChunk(world, cx, cz);
    }
    world.dirty.clear();
  }

  /** Send one cube along a high arc to the island, sparking at both ends. */
  function launchBlock(from, to, color, seconds, onArrive) {
    const mesh = new THREE.Mesh(cubeGeo, launchMat(color));
    mesh.position.copy(from);
    mesh.castShadow = false;
    launchGroup.add(mesh);
    const span = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    const lift = 4 + span * 0.3;
    launches.push({
      mesh,
      from: new THREE.Vector3(from.x, from.y, from.z),
      to: new THREE.Vector3(to.x, to.y, to.z),
      apex: new THREE.Vector3((from.x + to.x) / 2, Math.max(from.y, to.y) + lift, (from.z + to.z) / 2),
      t: 0,
      dur: seconds,
      onArrive,
      spin: new THREE.Vector3(Math.random() * 7 + 4, Math.random() * 7 + 4, Math.random() * 3 + 2),
    });
    burst(from, color, 7, 3.4);
  }

  /** Spark burst at a point. */
  function burst(pos, color, count = 10, speed = 3) {
    let used = 0;
    for (const p of particles) {
      if (p.life > 0) continue;
      p.life = 0.4 + Math.random() * 0.55;
      p.max = p.life;
      p.spin = (Math.random() - 0.5) * 9;
      p.mesh.material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      p.mesh.position.copy(pos);
      p.mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      p.mesh.scale.setScalar(0.6 + Math.random() * 1.1);
      p.mesh.visible = true;
      p.vel.set((Math.random() - 0.5) * speed, Math.random() * speed * 0.8 + 0.6, (Math.random() - 0.5) * speed);
      used += 1;
      if (used >= count) break;
    }
  }

  /** A loose block dropping from the island down to the quarry floor. */
  function fallBlock(from, to, color, seconds, onLand) {
    const mesh = new THREE.Mesh(cubeGeo, launchMat(color));
    mesh.position.set(from.x, from.y, from.z);
    launchGroup.add(mesh);
    falls.push({
      mesh,
      from: new THREE.Vector3(from.x, from.y, from.z),
      to: new THREE.Vector3(to.x, to.y, to.z),
      t: 0, dur: seconds, onLand,
    });
    burst(from, color, 5, 1.8);
  }

  /** Loose blocks lying on the ground, waiting to be picked up into the pack. */
  function syncPickups(list) {
    while (pickupGroup.children.length > list.length) pickupGroup.remove(pickupGroup.children[pickupGroup.children.length - 1]);
    while (pickupGroup.children.length < list.length) {
      const mesh = new THREE.Mesh(cubeGeo, launchMat('#e4f7ee'));
      mesh.scale.setScalar(0.62);
      pickupGroup.add(mesh);
    }
    list.forEach((p, i) => {
      const mesh = pickupGroup.children[i];
      mesh.position.set(p.x, p.y + 0.25 + Math.sin(p.bob) * 0.1, p.z);
      mesh.rotation.y = p.bob * 0.8;
    });
  }

  /** Reflect the live wisp list into meshes. */
  function syncWisps(wisps, heartbeats) {
    while (wispGroup.children.length > wisps.length) wispGroup.remove(wispGroup.children[wispGroup.children.length - 1]);
    while (wispGroup.children.length < wisps.length) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(wispCore, wispMatCore));
      const shell = new THREE.Mesh(wispShell, wispMatShell);
      shell.scale.setScalar(1.25);
      g.add(shell);
      const flare = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), wispMatCore);
      flare.position.set(0.18, 0.1, 0.3);
      g.add(flare);
      wispGroup.add(g);
    }
    wisps.forEach((wisp, i) => {
      const g = wispGroup.children[i];
      g.position.set(wisp.x, wisp.y + Math.sin(wisp.phase) * 0.28, wisp.z);
      g.rotation.y = wisp.phase * 0.6;
      const pulse = 0.9 + Math.sin(wisp.phase * 3) * 0.12;
      g.scale.setScalar(pulse);
      g.visible = wisp.alive !== false;
    });
    for (const h of heartbeats) burst(h.pos, 0xffab54, 5, 2.2);
  }

  function setHighlight(hit) {
    if (!hit) {
      highlight.visible = false;
      return;
    }
    highlight.visible = true;
    highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  }

  /** Sky colour shifts toward dusk as the day dies. */
  function setDaylight(ratio) {
    const warm = new THREE.Color(SKY.dusk);
    const deep = new THREE.Color(SKY.night);
    const mid = new THREE.Color(SKY.mid);
    const top = new THREE.Color(SKY.top);
    const low = new THREE.Color(SKY.low);
    const k = 1 - Math.max(0, Math.min(1, ratio));
    skyUniforms.midColor.value.copy(mid).lerp(warm, k * 0.55);
    skyUniforms.topColor.value.copy(top).lerp(deep, k * 0.6);
    skyUniforms.lowColor.value.copy(low).lerp(warm, k * 0.7);
    skyUniforms.glowColor.value.set(SKY.sun).lerp(warm, k);
    sun.position.copy(sunDir).multiplyScalar(190);
    sun.position.y += (ratio - 0.65) * 90;
    sunHalo.position.copy(sun.position);
    key.intensity = 1.25 * (0.6 + ratio * 0.4);
    scene.fog.color.copy(new THREE.Color(SKY.fog)).lerp(warm, k * 0.5);
  }

  function update(dt, elapsed) {
    for (let i = launches.length - 1; i >= 0; i -= 1) {
      const l = launches[i];
      l.t += dt;
      const u = Math.min(1, l.t / l.dur);
      const e = u * u * (3 - 2 * u);
      const a = l.from, b = l.apex, c = l.to;
      l.mesh.position.set(
        (1 - e) * (1 - e) * a.x + 2 * (1 - e) * e * b.x + e * e * c.x,
        (1 - e) * (1 - e) * a.y + 2 * (1 - e) * e * b.y + e * e * c.y,
        (1 - e) * (1 - e) * a.z + 2 * (1 - e) * e * b.z + e * e * c.z,
      );
      l.mesh.rotation.x += l.spin.x * dt;
      l.mesh.rotation.y += l.spin.y * dt;
      l.mesh.rotation.z += l.spin.z * dt;
      l.mesh.scale.setScalar(0.86 + Math.sin(u * Math.PI) * 0.35);
      if (Math.random() < 0.35) burst(l.mesh.position, 0xd8f7e8, 1, 0.7);
      if (u >= 1) {
        launchGroup.remove(l.mesh);
        launches.splice(i, 1);
        if (l.onArrive) l.onArrive();
      }
    }
    for (let i = falls.length - 1; i >= 0; i -= 1) {
      const f = falls[i];
      f.t += dt;
      const u = Math.min(1, f.t / f.dur);
      f.mesh.position.set(f.from.x, f.from.y + (f.to.y - f.from.y) * u * u, f.from.z);
      f.mesh.rotation.x += dt * 3;
      f.mesh.rotation.z += dt * 2;
      if (u >= 1) {
        launchGroup.remove(f.mesh);
        if (f.onLand) f.onLand();
        falls.splice(i, 1);
      }
    }
    for (const p of particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.vel.y -= 11 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.6 * dt;
      p.mesh.material.opacity = Math.min(1, (p.life / p.max) * 1.6);
    }
    for (let i = 0; i < clouds.children.length; i += 1) {
      const puff = clouds.children[i];
      puff.position.x += cloudDrift[i] * dt;
      if (puff.position.x > 94) puff.position.x = -10;
    }
    lavaGlow.material.opacity = 0.72 + Math.sin(elapsed * 2.1) * 0.1;
    lavaLight.intensity = 2.2 + Math.sin(elapsed * 3.3) * 0.45;
    beacon.material.opacity = 0.24 + Math.sin(elapsed * 1.7) * 0.07;
  }

  /** Place the camera from the game state and draw the frame. */
  function render(state) {
    const { pos, yaw, pitch } = state;
    camera.position.set(pos.x, pos.y, pos.z);
    camera.rotation.set(0, 0, 0);
    camera.rotateY(yaw);
    camera.rotateX(pitch);
    sky.position.set(camera.position.x, 0, camera.position.z);
    renderer.render(scene, camera);
  }

  return {
    scene, camera, renderer,
    resize, buildWorld, flushDirty, launchBlock, fallBlock, syncPickups, burst, syncWisps, setHighlight,
    setDaylight, update, render, highlight,
  };
}
