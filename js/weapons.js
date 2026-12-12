// GunGame P2P - Weapon Definitions & Progression System

export const WEAPONS = [
  {
    id: 'pistol',
    name: 'PISTOL',
    icon: '🔫',
    level: 1,
    damage: 28,
    fireRate: 350,      // ms between shots
    spread: 0.02,       // radians
    range: 400,
    bulletSpeed: 800,
    magazine: 12,
    reserve: 60,
    reloadTime: 1500,
    recoil: 0.08,
    color: '#8899aa',
    sound: 'pistol'
  },
  {
    id: 'smg',
    name: 'SMG',
    icon: '🔫',
    level: 2,
    damage: 18,
    fireRate: 85,
    spread: 0.045,
    range: 300,
    bulletSpeed: 750,
    magazine: 30,
    reserve: 90,
    reloadTime: 2000,
    recoil: 0.04,
    color: '#66aa88',
    sound: 'smg'
  },
  {
    id: 'rifle',
    name: 'RIFLE',
    icon: '🔫',
    level: 3,
    damage: 32,
    fireRate: 120,
    spread: 0.015,
    range: 500,
    bulletSpeed: 950,
    magazine: 30,
    reserve: 90,
    reloadTime: 2500,
    recoil: 0.06,
    color: '#4488cc',
    sound: 'rifle'
  },
  {
    id: 'sniper',
    name: 'SNIPER',
    icon: '🎯',
    level: 4,
    damage: 120,
    fireRate: 1200,
    spread: 0.001,
    range: 1000,
    bulletSpeed: 2000,
    magazine: 5,
    reserve: 20,
    reloadTime: 3000,
    recoil: 0.25,
    color: '#aa66cc',
    sound: 'sniper'
  },
  {
    id: 'shotgun',
    name: 'SHOTGUN',
    icon: '💥',
    level: 5,
    damage: 12,         // per pellet
    pellets: 8,
    fireRate: 800,
    spread: 0.15,
    range: 180,
    bulletSpeed: 500,
    magazine: 6,
    reserve: 24,
    reloadTime: 2800,
    recoil: 0.35,
    color: '#cc8844',
    sound: 'shotgun'
  },
  {
    id: 'knife',
    name: 'GOLDEN KNIFE',
    icon: '🔪',
    level: 6,
    damage: 100,
    fireRate: 500,
    spread: 0,
    range: 60,
    bulletSpeed: 0,     // melee
    magazine: 1,
    reserve: 999,
    reloadTime: 0,
    recoil: 0,
    color: '#ffcc00',
    sound: 'knife',
    isMelee: true
  }
];

export const WEAPON_PROGRESSION = WEAPONS.map(w => w.id);

export function getWeaponById(id) {
  return WEAPONS.find(w => w.id === id);
}

export function getWeaponByLevel(level) {
  return WEAPONS.find(w => w.level === level);
}

export function getNextWeapon(currentWeaponId) {
  const current = getWeaponById(currentWeaponId);
  if (!current) return getWeaponByLevel(1);
  const nextLevel = current.level + 1;
  if (nextLevel > WEAPONS.length) return null; // Winner!
  return getWeaponByLevel(nextLevel);
}

export function getPreviousWeapon(currentWeaponId) {
  const current = getWeaponById(currentWeaponId);
  if (!current) return getWeaponByLevel(1);
  const prevLevel = current.level - 1;
  if (prevLevel < 1) return getWeaponByLevel(1);
  return getWeaponByLevel(prevLevel);
}

export class WeaponInstance {
  constructor(weaponId) {
    const def = getWeaponById(weaponId);
    this.def = def;
    this.id = weaponId;
    this.currentAmmo = def.magazine;
    this.reserveAmmo = def.reserve;
    this.lastFireTime = 0;
    this.isReloading = false;
    this.reloadStartTime = 0;
  }

  canFire(now) {
    if (this.isReloading) return false;
    if (this.currentAmmo <= 0) return false;
    return now - this.lastFireTime >= this.def.fireRate;
  }

  fire(now) {
    if (!this.canFire(now)) return false;
    this.currentAmmo--;
    this.lastFireTime = now;
    return true;
  }

  startReload(now) {
    if (this.isReloading) return false;
    if (this.currentAmmo === this.def.magazine) return false;
    if (this.reserveAmmo <= 0 && !this.def.isMelee) return false;
    this.isReloading = true;
    this.reloadStartTime = now;
    return true;
  }

  updateReload(now) {
    if (!this.isReloading) return false;
    if (now - this.reloadStartTime >= this.def.reloadTime) {
      this.finishReload();
      return true;
    }
    return false;
  }

  finishReload() {
    if (this.def.isMelee) {
      this.currentAmmo = 1;
    } else {
      const needed = this.def.magazine - this.currentAmmo;
      const available = Math.min(needed, this.reserveAmmo);
      this.currentAmmo += available;
      this.reserveAmmo -= available;
    }
    this.isReloading = false;
  }

  getReloadProgress(now) {
    if (!this.isReloading) return 1;
    return Math.min(1, (now - this.reloadStartTime) / this.def.reloadTime);
  }

  toState() {
    return {
      id: this.id,
      currentAmmo: this.currentAmmo,
      reserveAmmo: this.reserveAmmo,
      isReloading: this.isReloading
    };
  }

  static fromState(state) {
    const inst = new WeaponInstance(state.id);
    inst.currentAmmo = state.currentAmmo;
    inst.reserveAmmo = state.reserveAmmo;
    inst.isReloading = state.isReloading;
    return inst;
  }
}