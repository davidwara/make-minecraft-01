// Rendering: one instanced cube mesh for exposed terrain, one for the sky
// island, a sky dome, a sun and a floating cloud layer. Everything is blocky.

import { BLOCKS, ISLAND, WORLD } from './config.js';

// three.min.js is loaded as a classic script before this module runs.
const THREE = window.THREE;

const SKY = { zenith: '#7cc3e2', horizon: '#d6eef2' };

const tmpMatrix = new THREE.Matrix4();
const tmpColor = new THREE.Color();
const tmpQuat = new THREE.Quaternion();
const tmpVec = new THREE.Vector3();
const tmpScale = new THREE.Vector3(1, 1, 1);

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(SKY.horizon);
    this.scene.fog = new THREE.Fog(SKY.horizon, 46, 118);

    this.camera = new THREE.PerspectiveCamera(70, 1, 0.08, 400);

    this.buildLights();
    this.buildSky();

    const cube = new THREE.BoxGeometry(1, 1, 1);
    // InstancedMesh colours arrive through instanceColor; do NOT also ask for vertexColors,
    // or the shader looks for a missing attribute and every block renders black.
    const terrainMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.terrainMesh = new THREE.InstancedMesh(cube, terrainMat, 24000);
    this.terrainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.terrainMesh.castShadow = true;
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.count = 0;
    this.terrainMesh.frustumCulled = false;
    this.scene.add(this.terrainMesh);
    this.terrainLookup = new Int32Array(24000);

    const islandMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.islandMesh = new THREE.InstancedMesh(cube, islandMat, ISLAND.maxSlots + 8);
    this.islandMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.islandMesh.castShadow = true;
    this.islandMesh.receiveShadow = true;
    this.islandMesh.count = 0;
    this.islandMesh.frustumCulled = false;
    this.scene.add(this.islandMesh);
    this.islandEdges = [];

    this.pickables = [];
    this.resize();
  }

  buildLights() {
    // A neutral ground bounce: a green one stains every shaded block face green.
    this.hemi = new THREE.HemisphereLight(SKY.zenith, 0x8b8b78, 1.02);
    this.scene.add(this.hemi);

    const sun = new THREE.DirectionalLight(0xfff2cf, 1.5);
    sun.position.set(-38, 66, 26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const cam = sun.shadow.camera;
    cam.left = -48;
    cam.right = 48;
    cam.top = 48;
    cam.bottom = -48;
    cam.near = 1;
    cam.far = 190;
    sun.shadow.bias = -0.0012;
    this.scene.add(sun);
    this.sun = sun;

    // A warm rim light so the island reads against the sky.
    const rim = new THREE.DirectionalLight(0x8fc6ff, 0.35);
    rim.position.set(30, 12, -40);
    this.scene.add(rim);
  }

  buildSky() {
    const domeGeo = new THREE.SphereGeometry(220, 20, 14);
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        // A raw ShaderMaterial writes straight to the sRGB target: pass sRGB values as-is.
        top: { value: new THREE.Color(SKY.zenith) },
        bottom: { value: new THREE.Color(SKY.horizon) },
      },
      vertexShader: `
        varying float vH;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vH = normalize(world.xyz).y;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: `
        uniform vec3 top;
        uniform vec3 bottom;
        varying float vH;
        void main() {
          float t = smoothstep(-0.15, 0.55, vH);
          gl_FragColor = vec4(mix(bottom, top, t), 1.0);
        }
      `,
    });
    this.dome = new THREE.Mesh(domeGeo, domeMat);
    this.dome.frustumCulled = false;
    this.scene.add(this.dome);

    // A big flat sun disc far away.
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(9, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.95 }),
    );
    sunDisc.position.set(-70, 108, -150);
    sunDisc.lookAt(0, 0, 0);
    this.scene.add(sunDisc);

    // Blocky clouds drifting above the quarry.
    this.clouds = new THREE.Group();
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 });
    const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
    const rows = [
      [-26, 58, -30, 9, 1.4, 5],
      [22, 64, -18, 7, 1.2, 4],
      [4, 70, 24, 11, 1.6, 6],
      [-30, 66, 18, 6, 1.1, 4],
      [34, 61, 30, 8, 1.3, 5],
    ];
    for (const [cx, cy, cz, w, h, d] of rows) {
      for (let i = 0; i < 5; i++) {
        const box = new THREE.Mesh(cloudGeo, cloudMat);
        box.position.set(
          cx + (i - 2) * w * 0.36 + ((i * 37) % 5) * 0.4,
          cy + ((i * 13) % 3) * 0.7,
          cz + ((i * 19) % 7) - 3,
        );
        box.scale.set(w * (0.5 + ((i * 7) % 5) * 0.12), h, d * (0.6 + ((i * 11) % 4) * 0.14));
        this.clouds.add(box);
      }
    }
    this.scene.add(this.clouds);
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  /** Rebuild the terrain instances from the world's exposed blocks. */
  rebuildTerrain(world) {
    const blocks = world.exposedBlocks();
    const count = Math.min(blocks.length, this.terrainMesh.instanceMatrix.count);
    for (let i = 0; i < count; i++) {
      const b = blocks[i];
      tmpVec.set(b.x + 0.5, b.y + 0.5, b.z + 0.5);
      tmpMatrix.compose(tmpVec, tmpQuat, tmpScale);
      this.terrainMesh.setMatrixAt(i, tmpMatrix);
      const def = BLOCKS[b.t] || BLOCKS[1];
      tmpColor.set(def.color);
      const shade = 1 + (((b.x * 7 + b.z * 13 + b.y * 3) % 5) - 2) * 0.028;
      tmpColor.multiplyScalar(shade);
      this.terrainMesh.setColorAt(i, tmpColor);
      this.terrainLookup[i] = world.index(b.x, b.y, b.z);
    }
    this.terrainMesh.count = count;
    this.terrainMesh.instanceMatrix.needsUpdate = true;
    if (this.terrainMesh.instanceColor) this.terrainMesh.instanceColor.needsUpdate = true;
    this.terrainMesh.computeBoundingSphere();
    world.dirty = false;
  }

  /** Rebuild the island from the world's ordered cell list. */
  rebuildIsland(world) {
    const cells = world.islandCells();
    const count = Math.min(cells.length, this.islandMesh.instanceMatrix.count);
    for (let i = 0; i < count; i++) {
      const c = cells[i];
      tmpVec.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
      const pop = c.pop || 1;
      tmpScale.set(pop, pop, pop);
      tmpMatrix.compose(tmpVec, tmpQuat, tmpScale);
      this.islandMesh.setMatrixAt(i, tmpMatrix);
      tmpColor.set(BLOCKS[c.type] ? BLOCKS[c.type].color : '#c3d4e6');
      const tint = 1 + (((i * 7) % 5) - 2) * 0.03;
      tmpColor.multiplyScalar(tint);
      this.islandMesh.setColorAt(i, tmpColor);
    }
    tmpScale.set(1, 1, 1);
    this.islandMesh.count = count;
    this.islandMesh.instanceMatrix.needsUpdate = true;
    if (this.islandMesh.instanceColor) this.islandMesh.instanceColor.needsUpdate = true;
    this.islandMesh.computeBoundingSphere();
  }

  /** Which world voxel does a ray hit first? */
  pick(raycaster, world) {
    this.pickables.length = 0;
    if (this.terrainMesh.count > 0) this.pickables.push(this.terrainMesh);
    if (this.islandMesh.count > 0) this.pickables.push(this.islandMesh);
    const hits = raycaster.intersectObjects(this.pickables, false);
    for (const hit of hits) {
      if (hit.instanceId === undefined) continue;
      let voxel = null;
      if (hit.object === this.terrainMesh) {
        const idx = this.terrainLookup[hit.instanceId];
        voxel = this.decode(idx);
      } else {
        const c = world.islandCells()[hit.instanceId];
        if (c) voxel = { x: c.x, y: c.y, z: c.z, island: true };
      }
      if (!voxel) continue;
      let nx = 0;
      let ny = 0;
      let nz = 0;
      if (hit.face && hit.face.normal) {
        nx = hit.face.normal.x;
        ny = hit.face.normal.y;
        nz = hit.face.normal.z;
      }
      return { ...voxel, nx, ny, nz };
    }
    return null;
  }

  decode(idx) {
    if (idx <= 0) return null;
    const S = WORLD.size;
    const x = idx % S;
    const z = Math.floor(idx / S) % S;
    const y = Math.floor(idx / (S * S));
    return { x, y, z };
  }

  updateCamera(player) {
    const dir = player.direction();
    this.camera.position.set(player.x, player.eyeY, player.z);
    this.camera.lookAt(
      player.x + dir.x * 12,
      player.eyeY + dir.y * 12,
      player.z + dir.z * 12,
    );
  }

  setCameraPose(pos, look) {
    this.camera.position.set(pos.x, pos.y, pos.z);
    this.camera.lookAt(look.x, look.y, look.z);
  }

  animate(t, dt) {
    this.clouds.rotation.y = t * 0.006;
    this.dome.position.set(this.camera.position.x, 0, this.camera.position.z);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
