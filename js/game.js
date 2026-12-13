// GunGame 3D - Pro Tactical Arena Engine + AI Bots + Skybox

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.init3D();
    this.setupControls();
    this.createArena();
    this.createSkybox();
    this.createGunViewmodel();
    this.setupBots();
    this.running = false;

    // Game state
    this.localPlayer = { hp: 100, maxHp: 100, kills: 0 };
    this.players = new Map();
    this.bots = [];
    this.bullets = [];
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2(0, 0);

    // Animation / VFX
    this.bobAmount = 0;
    this.gunRecoil = 0;
    this.flashLife = 0;
    this.screenShake = 0;
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050811);
    this.scene.fog = new THREE.FogExp2(0x050811, 0.015);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(0, 1.7, 5);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Dynamic Multi-Color Cyber Lighting
    const ambientLight = new THREE.AmbientLight(0x223344, 0.8);
    this.scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0x00d4aa, 0x111122, 0.6);
    hemiLight.position.set(0, 50, 0);
    this.scene.add(hemiLight);

    // Arena Central Spotlight
    this.spotLight = new THREE.SpotLight(0x00d4aa, 3, 100, Math.PI / 4, 0.5);
    this.spotLight.position.set(0, 30, 0);
    this.spotLight.castShadow = true;
    this.scene.add(this.spotLight);

    this.muzzleLight = new THREE.PointLight(0xffaa00, 0, 15);
    this.scene.add(this.muzzleLight);
  }

  createSkybox() {
    // Starfield Background
    const starGeo = new THREE.BufferGeometry();
    const starCount = 1500;
    const starPos = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount * 3; i += 3) {
      starPos[i] = (Math.random() - 0.5) * 500;
      starPos[i + 1] = Math.random() * 200;
      starPos[i + 2] = (Math.random() - 0.5) * 500;
    }

    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0x00ffcc, size: 0.7, transparent: true, opacity: 0.8 });
    this.starfield = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starfield);
  }

  createArena() {
    // Sci-Fi Metallic Floor
    const floorGeo = new THREE.PlaneGeometry(120, 120);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0a0f18,
      roughness: 0.2,
      metalness: 0.8
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Glowing Arena Grid
    const grid = new THREE.GridHelper(120, 40, 0x00d4aa, 0x05101a);
    grid.position.y = 0.02;
    grid.material.opacity = 0.3;
    grid.material.transparent = true;
    this.scene.add(grid);

    // Futuristic Towers with glowing tops
    for (let i = 0; i < 18; i++) {
      const height = 8 + Math.random() * 12;
      const radius = 1.5 + Math.random() * 1.5;
      const geo = new THREE.CylinderGeometry(radius * 0.7, radius, height, 8);
      const mat = new THREE.MeshStandardMaterial({ color: 0x111622, roughness: 0.3, metalness: 0.7 });
      const tower = new THREE.Mesh(geo, mat);

      const x = (Math.random() - 0.5) * 80;
      const z = (Math.random() - 0.5) * 80;
      tower.position.set(x, height / 2, z);
      tower.castShadow = true;
      tower.receiveShadow = true;
      this.scene.add(tower);

      // Neon Rings on Towers
      const ringGeo = new THREE.TorusGeometry(radius + 0.1, 0.05, 8, 24);
      const ringMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x00d4aa : 0xff0066 });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = height * 0.4;
      tower.add(ring);
    }
  }

  createGunViewmodel() {
    this.gunGroup = new THREE.Group();
    this.camera.add(this.gunGroup);
    this.scene.add(this.camera);

    // Cyberpunk Combat Rifle
    const bodyGeo = new THREE.BoxGeometry(0.08, 0.12, 0.4);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x080808, metalness: 0.9, roughness: 0.2 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);

    const barrelGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.3);
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 1 });
    const barrel = new THREE.Mesh(barrelGeo, barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.3);

    const neonStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.01, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x00ffcc })
    );
    neonStripe.position.set(0, 0.06, -0.05);

    // Muzzle Flash Effect
    const flashGeo = new THREE.SphereGeometry(0.06, 8, 8);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffcc00, transparent: true, opacity: 0 });
    this.muzzleFlashMesh = new THREE.Mesh(flashGeo, flashMat);
    this.muzzleFlashMesh.position.set(0, 0.02, -0.45);

    this.gunGroup.add(body, barrel, neonStripe, this.muzzleFlashMesh);
    this.gunGroup.position.set(0.25, -0.2, -0.4);
  }

  setupBots() {
    // Add 3 Roaming Combat Bots
    for (let i = 0; i < 3; i++) {
      const bot = this.createBotMesh(`BOT_${i + 1}`);
      bot.position.set((Math.random() - 0.5) * 50, 0, (Math.random() - 0.5) * 50);
      bot.userData = {
        name: `BOT_${i + 1}`,
        target: new THREE.Vector3(),
        changeDirTime: 0,
        hp: 100
      };
      this.scene.add(bot);
      this.bots.push(bot);
    }
  }

  createBotMesh(name) {
    const group = new THREE.Group();
    // Torso
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.4, 0.9, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x1a1a24, metalness: 0.8, roughness: 0.3 })
    );
    body.position.y = 0.85;
    body.castShadow = true;
    group.add(body);

    // Menacing Red Visor
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.1, 0.2),
      new THREE.MeshBasicMaterial({ color: 0xff0044 })
    );
    visor.position.set(0, 1.45, 0.3);
    group.add(visor);

    // Attached Weapon
    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x0a0a0a })
    );
    gun.position.set(0.35, 1.0, 0.3);
    group.add(gun);

    return group;
  }

  setupControls() {
    this.move = { forward: false, backward: false, left: false, right: false };
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');

    this.canvas.addEventListener('mousedown', (e) => {
      if (document.pointerLockElement !== this.canvas) {
        this.canvas.requestPointerLock();
      } else if (e.button === 0) {
        this.shoot();
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.euler.setFromQuaternion(this.camera.quaternion);
        this.euler.y -= e.movementX * 0.002;
        this.euler.x -= e.movementY * 0.002;
        this.euler.x = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.euler.x));
        this.camera.quaternion.setFromEuler(this.euler);

        // Dynamic Gun Sway
        this.gunGroup.position.x += e.movementX * 0.0004;
        this.gunGroup.position.y -= e.movementY * 0.0004;
      }
    });

    document.addEventListener('keydown', (e) => this.setKey(e, true));
    document.addEventListener('keyup', (e) => this.setKey(e, false));
  }

  setKey(e, isDown) {
    switch (e.code) {
      case 'KeyW': this.move.forward = isDown; break;
      case 'KeyS': this.move.backward = isDown; break;
      case 'KeyA': this.move.left = isDown; break;
      case 'KeyD': this.move.right = isDown; break;
    }
  }

  shoot() {
    this.gunRecoil = 0.12;
    this.flashLife = 0.06;
    this.screenShake = 0.03;

    // Raycast Shooting
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const targets = [...this.bots, ...Array.from(this.players.values()).map(p => p.group)];
    const hits = this.raycaster.intersectObjects(targets, true);

    if (hits.length > 0) {
      const hit = hits[0];
      this.createSparks(hit.point);

      // Bot Hit Logic
      this.bots.forEach(bot => {
        if (bot.children.includes(hit.object) || bot === hit.object) {
          bot.userData.hp -= 35;
          if (bot.userData.hp <= 0) {
            this.scene.remove(bot);
            this.bots = this.bots.filter(b => b !== bot);
            this.localPlayer.kills++;
            this.updateScoreUI();
          }
        }
      });
    }
  }

  createSparks(pos) {
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 4, 4),
      new THREE.MeshBasicMaterial({ color: 0xff0044 })
    );
    spark.position.copy(pos);
    this.scene.add(spark);
    setTimeout(() => this.scene.remove(spark), 100);
  }

  updateScoreUI() {
    const el = document.getElementById('weapon-level');
    if (el) el.textContent = `KILLS: ${this.localPlayer.kills}`;
  }

  update(dt) {
    // Player Movement
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    camDir.y = 0; camDir.normalize();
    const camSide = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), camDir).negate();

    const dir = new THREE.Vector3();
    if (this.move.forward) dir.add(camDir);
    if (this.move.backward) dir.sub(camDir);
    if (this.move.left) dir.sub(camSide);
    if (this.move.right) dir.add(camSide);

    if (dir.length() > 0) {
      dir.normalize();
      this.camera.position.addScaledVector(dir, dt * 9);
      this.bobAmount += dt * 14;
      this.camera.position.y = 1.7 + Math.sin(this.bobAmount) * 0.04;
    } else {
      this.bobAmount += dt * 2;
      this.camera.position.y = 1.7 + Math.sin(this.bobAmount) * 0.01;
    }

    // Screen Shake Effect
    if (this.screenShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.screenShake;
      this.camera.position.y += (Math.random() - 0.5) * this.screenShake;
      this.screenShake *= 0.8;
    }

    // Viewmodel Recoil & Recovery
    this.gunGroup.position.x += (0.25 - this.gunGroup.position.x) * 0.15;
    this.gunGroup.position.y += (-0.2 - this.gunGroup.position.y - this.gunRecoil) * 0.15;
    this.gunGroup.position.z = -0.4 + this.gunRecoil;
    this.gunRecoil *= 0.75;

    // Dynamic Muzzle Flash
    if (this.flashLife > 0) {
      this.flashLife -= dt;
      this.muzzleFlashMesh.material.opacity = 1;
      this.muzzleLight.intensity = 8;
      this.muzzleLight.position.copy(this.camera.position).add(camDir.multiplyScalar(0.6));
    } else {
      this.muzzleFlashMesh.material.opacity = 0;
      this.muzzleLight.intensity = 0;
    }

    // Roaming AI Bot Logic
    const time = performance.now() * 0.001;
    this.bots.forEach(bot => {
      if (time > bot.userData.changeDirTime) {
        bot.userData.target.set(
          (Math.random() - 0.5) * 70,
          0,
          (Math.random() - 0.5) * 70
        );
        bot.userData.changeDirTime = time + 3 + Math.random() * 3;
      }
      bot.position.lerp(bot.userData.target, 0.005);
      bot.lookAt(bot.userData.target.x, 0.85, bot.userData.target.z);
    });

    // Rotate Skybox slowly
    if (this.starfield) {
      this.starfield.rotation.y += 0.0003;
    }
  }

  start() {
    this.running = true;
    this.clock = new THREE.Clock();
    this.animate();
  }

  animate() {
    if (!this.running) return;
    requestAnimationFrame(() => this.animate());
    const dt = this.clock.getDelta();
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}