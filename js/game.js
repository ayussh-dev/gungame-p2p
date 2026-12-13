// GunGame 3D - Three.js Engine

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.init3D();
    this.running = false;
  }

  init3D() {
    // 1. Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050810);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(0, 2, 5);

    // 2. Renderer
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;

    // 3. Lighting
    const ambientLight = new THREE.AmbientLight(0x404040, 2);
    this.scene.add(ambientLight);

    const spotLight = new THREE.SpotLight(0x00d4aa, 1);
    spotLight.position.set(10, 10, 10);
    this.scene.add(spotLight);

    // 4. Ground (Arena)
    const floorGeo = new THREE.PlaneGeometry(100, 100);
    const floorMat = new THREE.MeshPhongMaterial({ color: 0x1a1f2e });
    this.floor = new THREE.Mesh(floorGeo, floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.scene.add(this.floor);

    // 5. Sample Wall (Arena geometry)
    const boxGeo = new THREE.BoxGeometry(2, 4, 2);
    const boxMat = new THREE.MeshPhongMaterial({ color: 0x00d4aa });
    this.wall = new THREE.Mesh(boxGeo, boxMat);
    this.wall.position.set(5, 2, 0);
    this.scene.add(this.wall);

    this.resize();
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  start() {
    this.running = true;
    this.animate();
  }

  animate() {
    if (!this.running) return;
    requestAnimationFrame(() => this.animate());

    // Rotate wall for test
    this.wall.rotation.y += 0.01;

    this.renderer.render(this.scene, this.camera);
  }
}