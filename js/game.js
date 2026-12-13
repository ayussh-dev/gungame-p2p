// GunGame 3D - Three.js Engine & PointerLock Controls

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.init3D();
    this.setupControls();
    this.running = false;
  }

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050810);
    this.scene.fog = new THREE.Fog(0x050810, 1, 50);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(0, 1.6, 5); // Eye-level height

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x404040, 2);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1);
    dirLight.position.set(10, 20, 10);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    // Floor
    const floorGeo = new THREE.PlaneGeometry(100, 100);
    const floorMat = new THREE.MeshPhongMaterial({ color: 0x1a1f2e });
    this.floor = new THREE.Mesh(floorGeo, floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);
  }

  setupControls() {
    this.move = { forward: false, backward: false, left: false, right: false };
    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');

    // Mouse Lock
    this.canvas.addEventListener('click', () => {
      this.canvas.requestPointerLock();
    });

    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.euler.setFromQuaternion(this.camera.quaternion);
        this.euler.y -= e.movementX * 0.002;
        this.euler.x -= e.movementY * 0.002;
        this.euler.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.euler.x));
        this.camera.quaternion.setFromEuler(this.euler);
      }
    });

    // Keyboard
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
    // Movement Logic
    this.direction.z = Number(this.move.backward) - Number(this.move.forward);
    this.direction.x = Number(this.move.right) - Number(this.move.left);
    this.direction.normalize();

    if (this.move.forward || this.move.backward) this.velocity.z = this.direction.z * 10;
    if (this.move.left || this.move.right) this.velocity.x = this.direction.x * 10;

    this.camera.position.addScaledVector(this.direction, dt * 10);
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