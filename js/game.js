// GunGame 3D - High-Fidelity Tactical Engine + Networking

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.init3D();
    this.setupControls();
    this.createArena();
    this.createGunViewmodel();
    this.running = false;

    // Game state
    this.localPlayer = null;
    this.players = new Map(); // peerId -> RemotePlayer mesh
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2(0, 0); // Center of screen for raycasting

    // Animation / Effects
    this.bobAmount = 0;
    this.bobSpeed = 10;
    this.gunRecoil = 0;
    this.flashLife = 0;
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020408);
    this.scene.fog = new THREE.FogExp2(0x020408, 0.05);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(0, 1.7, 0);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Cyberpunk Lighting
    const ambientLight = new THREE.AmbientLight(0x101020, 0.5);
    this.scene.add(ambientLight);

    // Dynamic Muzzle Flash Light
    this.muzzleLight = new THREE.PointLight(0xffaa00, 0, 10);
    this.scene.add(this.muzzleLight);

    this.mainLight = new THREE.PointLight(0x00d4aa, 2, 80);
    this.mainLight.position.set(0, 15, 0);
    this.mainLight.castShadow = true;
    this.scene.add(this.mainLight);
  }

  createArena() {
    // Sci-fi Floor
    const floorGeo = new THREE.PlaneGeometry(100, 100);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1, metalness: 0.8 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(100, 50, 0x00d4aa, 0x020408);
    grid.position.y = 0.01;
    grid.material.opacity = 0.15;
    grid.material.transparent = true;
    this.scene.add(grid);

    // Tactical Covers
    const crateGeo = new THREE.BoxGeometry(2, 2, 2);
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x222222 });

    for(let i = 0; i < 25; i++) {
      const crate = new THREE.Mesh(crateGeo, crateMat);
      crate.position.set((Math.random() - 0.5) * 60, 1, (Math.random() - 0.5) * 60);
      crate.castShadow = true;
      crate.receiveShadow = true;
      this.scene.add(crate);

      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(crateGeo), new THREE.LineBasicMaterial({ color: 0x00d4aa }));
      crate.add(edge);
    }
  }

  createGunViewmodel() {
    this.gunGroup = new THREE.Group();
    this.camera.add(this.gunGroup);
    this.scene.add(this.camera);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.15, 0.5), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 1 }));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4), new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 1 }));
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.3);

    // Muzzle Flash Mesh (Simple billboard)
    const flashGeo = new THREE.SphereGeometry(0.05, 8, 8);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0 });
    this.muzzleFlashMesh = new THREE.Mesh(flashGeo, flashMat);
    this.muzzleFlashMesh.position.set(0, 0.03, -0.5);
    this.gunGroup.add(this.muzzleFlashMesh);

    this.gunGroup.add(body, barrel);
    this.gunGroup.position.set(0.3, -0.25, -0.5);
  }

  setupControls() {
    this.move = { forward: false, backward: false, left: false, right: false };
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');

    this.canvas.addEventListener('mousedown', (e) => {
      if (document.pointerLockElement !== this.canvas) {
        this.canvas.requestPointerLock();
      } else if (e.button === 0) {
        this.tryShoot();
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.euler.setFromQuaternion(this.camera.quaternion);
        this.euler.y -= e.movementX * 0.002;
        this.euler.x -= e.movementY * 0.002;
        this.euler.x = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.euler.x));
        this.camera.quaternion.setFromEuler(this.euler);
        this.gunGroup.position.x += e.movementX * 0.0005; // Sway
        this.gunGroup.position.y -= e.movementY * 0.0005;
      }
    });

    document.addEventListener('keydown', (e) => this.setKey(e, true));
    document.addEventListener('keyup', (e) => this.setKey(e, false));
  }

  setKey(e, isDown) {
    switch(e.code) {
      case 'KeyW': this.move.forward = isDown; break;
      case 'KeyS': this.move.backward = isDown; break;
      case 'KeyA': this.move.left = isDown; break;
      case 'KeyD': this.move.right = isDown; break;
    }
  }

  createLocalPlayer(name, x, y) {
    this.localPlayer = { name, hp: 100, kills: 0 };
    this.camera.position.set(x / 40, 1.7, y / 40); // Scaling down from 2D coordinates
  }

  addRemotePlayer(id, name, x, y) {
    if (this.players.has(id)) return;

    // Tactical Robot Avatar
    const group = new THREE.Group();

    // Body
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1, 4, 8), new THREE.MeshStandardMaterial({ color: 0x222222 }));
    body.position.y = 0.9;
    group.add(body);

    // Neon Visor
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.2), new THREE.MeshBasicMaterial({ color: 0x00ffcc }));
    visor.position.set(0, 1.6, 0.3);
    group.add(visor);

    // Floating Gun
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.6), new THREE.MeshStandardMaterial({ color: 0x050505 }));
    gun.position.set(0.4, 1.2, 0.4);
    group.add(gun);

    group.position.set(x / 40, 0, y / 40);
    this.scene.add(group);
    this.players.set(id, { group, name, targetPos: group.position.clone(), targetRot: group.rotation.clone() });
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (p) {
      this.scene.remove(p.group);
      this.players.delete(id);
    }
  }

  updateRemoteState(id, state) {
    const p = this.players.get(id);
    if (p) {
      p.targetPos.set(state.x / 40, 0, state.y / 40);
      p.targetRot.y = state.angle;
    } else {
      this.addRemotePlayer(id, state.name, state.x, state.y);
    }
  }

  tryShoot() {
    this.gunRecoil = 0.1;
    this.flashLife = 0.05;

    // Raycast hit detection
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.scene.children, true);

    if (intersects.length > 0) {
      const hit = intersects[0];
      this.createImpactEffect(hit.point);
      // Check if we hit a player... logic here
    }

    // Network Sync
    if (window.network) {
      window.network.broadcastEvent('shoot', {
        pos: this.camera.position,
        dir: this.camera.getWorldDirection(new THREE.Vector3())
      });
    }
  }

  createImpactEffect(point) {
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.05), new THREE.MeshBasicMaterial({ color: 0x00ffcc }));
    spark.position.copy(point);
    this.scene.add(spark);
    setTimeout(() => this.scene.remove(spark), 100);
  }

  handleRemoteEvent(id, event) {
    if (event.eventType === 'shoot') {
      const p = this.players.get(id);
      if (p) {
        // Show remote muzzle flash
      }
    }
  }

  update(dt) {
    // Local Movement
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
      this.camera.position.addScaledVector(dir, dt * 10);
      this.bobAmount += dt * 12;
      this.camera.position.y = 1.7 + Math.sin(this.bobAmount) * 0.05;
    } else {
      this.bobAmount += dt * 2;
      this.camera.position.y = 1.7 + Math.sin(this.bobAmount) * 0.01;
    }

    // Gun Animations
    this.gunGroup.position.x += (0.3 - this.gunGroup.position.x) * 0.1;
    this.gunGroup.position.y += (-0.25 - this.gunGroup.position.y - this.gunRecoil) * 0.1;
    this.gunGroup.position.z = -0.5 + this.gunRecoil;
    this.gunRecoil *= 0.8;

    // Muzzle Flash
    if (this.flashLife > 0) {
      this.flashLife -= dt;
      this.muzzleFlashMesh.material.opacity = 1;
      this.muzzleLight.intensity = 5;
      this.muzzleLight.position.copy(this.camera.position).add(this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.5));
    } else {
      this.muzzleFlashMesh.material.opacity = 0;
      this.muzzleLight.intensity = 0;
    }

    // Smooth Remote Players
    this.players.forEach(p => {
      p.group.position.lerp(p.targetPos, 0.2);
      p.group.rotation.y += (p.targetRot.y - p.group.rotation.y) * 0.2;
    });

    // Sync to Network
    if (window.network && this.localPlayer) {
      window.network.updateMyState({
        x: this.camera.position.x * 40,
        y: this.camera.position.z * 40,
        angle: this.euler.y
      });
      window.network.broadcastState();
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

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}