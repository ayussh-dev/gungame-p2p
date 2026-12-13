// GunGame 3D - High-Fidelity Tactical Engine

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.init3D();
    this.setupControls();
    this.createArena();
    this.createGunViewmodel();
    this.running = false;

    // Animation state
    this.bobAmount = 0;
    this.bobSpeed = 10;
    this.swayAmount = 0.02;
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
    this.renderer.outputEncoding = THREE.sRGBEncoding;

    // Intense Cyberpunk Lighting
    const ambientLight = new THREE.AmbientLight(0x101020, 0.5);
    this.scene.add(ambientLight);

    this.mainLight = new THREE.PointLight(0x00d4aa, 2, 50);
    this.mainLight.position.set(0, 10, 0);
    this.mainLight.castShadow = true;
    this.scene.add(this.mainLight);

    // Side accent lights (Neon vibe)
    const blueLight = new THREE.PointLight(0x0066ff, 5, 20);
    blueLight.position.set(-15, 5, -15);
    this.scene.add(blueLight);

    const pinkLight = new THREE.PointLight(0xff0066, 5, 20);
    pinkLight.position.set(15, 5, 15);
    this.scene.add(pinkLight);
  }

  createArena() {
    // Sci-fi Floor
    const floorGeo = new THREE.PlaneGeometry(100, 100);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 0.1,
      metalness: 0.8,
    });
    this.floor = new THREE.Mesh(floorGeo, floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    // Grid Overlay
    const grid = new THREE.GridHelper(100, 50, 0x00d4aa, 0x020408);
    grid.position.y = 0.01;
    grid.material.opacity = 0.2;
    grid.material.transparent = true;
    this.scene.add(grid);

    // Tactical Covers (Crates/Pillars)
    const crateGeo = new THREE.BoxGeometry(2, 2, 2);
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.7, metalness: 0.3 });

    for(let i = 0; i < 20; i++) {
      const crate = new THREE.Mesh(crateGeo, crateMat);
      crate.position.set(
        (Math.random() - 0.5) * 40,
        1,
        (Math.random() - 0.5) * 40
      );
      crate.castShadow = true;
      crate.receiveShadow = true;
      this.scene.add(crate);

      // Add a neon trim to each crate
      const edgeGeo = new THREE.EdgesGeometry(crateGeo);
      const edgeMat = new THREE.LineBasicMaterial({ color: 0x00d4aa });
      const wireframe = new THREE.LineSegments(edgeGeo, edgeMat);
      crate.add(wireframe);
    }
  }

  createGunViewmodel() {
    // Professional Gun Viewmodel Group
    this.gunGroup = new THREE.Group();
    this.camera.add(this.gunGroup);
    this.scene.add(this.camera);

    // Gun Body (Tactical Matte Black)
    const bodyGeo = new THREE.BoxGeometry(0.1, 0.15, 0.5);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.5, metalness: 0.9 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);

    // Barrel
    const barrelGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.4);
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2, metalness: 1 });
    const barrel = new THREE.Mesh(barrelGeo, barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.3);

    // Neon Sight
    const sightGeo = new THREE.BoxGeometry(0.02, 0.02, 0.02);
    const sightMat = new THREE.MeshBasicMaterial({ color: 0x00ffcc });
    const sight = new THREE.Mesh(sightGeo, sightMat);
    sight.position.set(0, 0.08, -0.15);

    this.gunGroup.add(body, barrel, sight);

    // Position gun relative to camera
    this.gunGroup.position.set(0.3, -0.25, -0.5);
  }

  setupControls() {
    this.move = { forward: false, backward: false, left: false, right: false };
    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');

    this.canvas.addEventListener('click', () => this.canvas.requestPointerLock());

    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.euler.setFromQuaternion(this.camera.quaternion);
        this.euler.y -= e.movementX * 0.002;
        this.euler.x -= e.movementY * 0.002;
        this.euler.x = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.euler.x));
        this.camera.quaternion.setFromEuler(this.euler);

        // Gun Sway
        this.gunGroup.position.x += e.movementX * 0.0005;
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

  update(dt) {
    const isMoving = this.move.forward || this.move.backward || this.move.left || this.move.right;

    // 3D Movement Logic
    this.direction.set(0, 0, 0);
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    camDir.y = 0;
    camDir.normalize();

    const camSide = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), camDir).negate();

    if (this.move.forward) this.direction.add(camDir);
    if (this.move.backward) this.direction.sub(camDir);
    if (this.move.left) this.direction.sub(camSide);
    if (this.move.right) this.direction.add(camSide);

    if (this.direction.length() > 0) {
      this.direction.normalize();
      this.camera.position.addScaledVector(this.direction, dt * 8);

      // Walking Bobbing
      this.bobAmount += dt * this.bobSpeed;
      this.camera.position.y = 1.7 + Math.sin(this.bobAmount) * 0.03;
    } else {
      // Idle breathing
      this.bobAmount += dt * 2;
      this.camera.position.y = 1.7 + Math.sin(this.bobAmount) * 0.01;
    }

    // Gun Sway Recovery
    this.gunGroup.position.x += (0.3 - this.gunGroup.position.x) * 0.1;
    this.gunGroup.position.y += (-0.25 - this.gunGroup.position.y) * 0.1;

    // Gun Bobbing
    this.gunGroup.position.y += Math.sin(this.bobAmount) * 0.005;
    this.gunGroup.position.x += Math.cos(this.bobAmount * 0.5) * 0.002;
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