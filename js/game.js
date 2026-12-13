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
    this.players = new Map();
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2(0, 0);

    // Animation state
    this.bobAmount = 0;
    this.gunRecoil = 0;
    this.flashLife = 0;
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a0a); // Lighter background
    this.scene.fog = new THREE.FogExp2(0x0a0a0a, 0.02); // Better fog

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(0, 1.7, 5);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;

    // BRIGHTER LIGHTING
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    this.scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    hemiLight.position.set(0, 20, 0);
    this.scene.add(hemiLight);

    this.muzzleLight = new THREE.PointLight(0xffaa00, 0, 10);
    this.scene.add(this.muzzleLight);
  }

  createArena() {
    // Brighter Floor
    const floorGeo = new THREE.PlaneGeometry(100, 100);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // Add Tower Shapes
    for (let i = 0; i < 15; i++) {
        const height = 5 + Math.random() * 10;
        const geo = new THREE.CylinderGeometry(1.5, 1.5, height, 16);
        const mat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const tower = new THREE.Mesh(geo, mat);
        tower.position.set((Math.random() - 0.5) * 60, height / 2, (Math.random() - 0.5) * 60);
        tower.castShadow = true;
        this.scene.add(tower);

        // Neon trim for towers
        const edges = new THREE.EdgesGeometry(geo);
        const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x00d4aa }));
        tower.add(line);
    }
  }

  createGunViewmodel() {
    this.gunGroup = new THREE.Group();
    this.camera.add(this.gunGroup);

    // Gun Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.4), new THREE.MeshStandardMaterial({ color: 0x222222 }));
    body.position.set(0.2, -0.2, -0.3);
    this.gunGroup.add(body);

    // Muzzle flash
    this.muzzleFlashMesh = new THREE.Mesh(new THREE.SphereGeometry(0.05), new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0 }));
    this.muzzleFlashMesh.position.set(0.2, -0.15, -0.6);
    this.gunGroup.add(this.muzzleFlashMesh);
  }

  setupControls() {
    this.move = { forward: false, backward: false, left: false, right: false };
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.canvas.addEventListener('click', () => this.canvas.requestPointerLock());
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.euler.setFromQuaternion(this.camera.quaternion);
        this.euler.y -= e.movementX * 0.002;
        this.euler.x -= e.movementY * 0.002;
        this.euler.x = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.euler.x));
        this.camera.quaternion.setFromEuler(this.euler);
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