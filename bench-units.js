import * as THREE from "./music/vendor/three.module.min.js";

// The readout and the number of objects on the bar use the same total mass.
export function installBenchUnits(bar, plates) {
  const gramsPerPound = 453.59237;
  const units = {
    cash: [1, "dollars", 0], // Approximate grams per bill.
    lb: [gramsPerPound, "lbs", 0],
    kg: [1000, "kg", 1],
    banana: [118 / 0.64, "bananas", 0],
    gpu: [1826, "RTX 5090s", 1],
    milk: [8.6 * gramsPerPound, "gallons of milk", 1]
  };
  function part(parent, geometry, color, x = 0, y = 0, z = 0) {
    const item = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color, roughness: 0.68, side: THREE.DoubleSide
    }));
    item.position.set(x, y, z);
    item.castShadow = true;
    parent.add(item);
    return item;
  }
  function fruit(group) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-12, 7, 0), new THREE.Vector3(-9, -3, 1),
      new THREE.Vector3(-2, -8, 2), new THREE.Vector3(7, -7, 1), new THREE.Vector3(15, 1, 0)
    ]);
    const geometry = new THREE.TubeGeometry(curve, 16, 1, 6, false);
    const pos = geometry.attributes.position;
    const point = new THREE.Vector3();
    for (let i = 0; i <= 16; i++) {
      const center = curve.getPointAt(i / 16);
      const radius = 0.45 + 3.55 * Math.sin(Math.PI * i / 16) ** 0.75;
      for (let j = 0; j <= 6; j++) {
        const k = i * 7 + j;
        point.fromBufferAttribute(pos, k).sub(center).multiplyScalar(radius).add(center);
        pos.setXYZ(k, point.x, point.y, point.z);
      }
    }
    geometry.computeVertexNormals();
    part(group, geometry, 0xffcf44);
    part(group, new THREE.CylinderGeometry(0.9, 1.4, 4.5, 8), 0x725136, -12, 8.5).rotation.z = 0.22;
  }
  function card(group) {
    part(group, new THREE.BoxGeometry(38, 16, 4), 0xbdbeb8);
    part(group, new THREE.BoxGeometry(36.5, 14.5, 4.3), 0x252926);
    part(group, new THREE.BoxGeometry(10, 1.7, 1.5), 0xc49a51, 4, -8.5);
    for (const x of [-10, 10]) {
      const disc = part(group, new THREE.CylinderGeometry(6.3, 6.3, 0.7, 32), 0x101614, x, 0, 2.4);
      disc.rotation.x = Math.PI / 2;
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const blade = part(group, new THREE.SphereGeometry(1, 8, 6), 0x636862,
          x + 3.5*Math.cos(angle), 3.5*Math.sin(angle), 3);
        blade.scale.set(2.8, 0.8, 0.4);
        blade.rotation.z = angle + 0.45;
      }
    }
    part(group, new THREE.BoxGeometry(1.6, 18, 0.7), 0xc4c7bd, 0, 0, 2.5).rotation.z = -0.51;
  }
  function milkJug(group) {
    const body = new THREE.Shape();
    body.moveTo(-5, 0);
    body.lineTo(5, 0);
    body.quadraticCurveTo(6, 0, 6, 2);
    body.lineTo(6, 10);
    body.lineTo(2, 16);
    body.lineTo(-2, 16);
    body.quadraticCurveTo(-5, 13, -5.5, 11);
    body.lineTo(-6, 2);
    body.quadraticCurveTo(-6, 0, -5, 0);
    const handle = new THREE.Path();
    handle.absellipse(3, 11, 1.15, 2.15, 0, Math.PI * 2, true, 0.4);
    body.holes.push(handle);
    part(group, new THREE.ExtrudeGeometry(body, {depth: 8, bevelThickness: 0.45,
      bevelSize: 0.45, bevelSegments: 2}), 0xfffcf1, 0, 0, -4);
    part(group, new THREE.CylinderGeometry(2.2, 2.2, 1.8, 16), 0x3377aa, 0, 17);
    part(group, new THREE.BoxGeometry(7.5, 5.4, 0.25), 0x477da1, -0.6, 6.5, 4.5);
  }
  function cashBundle(group) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 112;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#e1e7cf";
    ctx.fillRect(0, 0, 256, 112);
    ctx.strokeStyle = "#60785b";
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 244, 100);
    ctx.fillStyle = "#3b5c49";
    ctx.font = "bold 55px Georgia";
    ctx.fillText("100", 18, 75);
    ctx.font = "bold 24px Georgia";
    ctx.fillText("100", 200, 34);
    ctx.fillStyle = "#ecd399";
    ctx.fillRect(141, 0, 32, 112);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    part(group, new THREE.BoxGeometry(18, 1.25, 7.8), 0xbfc9ae, 0, 0.625);
    part(group, new THREE.BoxGeometry(2.25, 1.3, 7.85), 0xe6cd92, 2.1, 0.65);
    const top = part(group, new THREE.PlaneGeometry(18, 7.8), 0xffffff, 0, 1.32);
    top.rotation.x = -Math.PI / 2;
    top.material.map = texture;
  }
  const builds = { banana: fruit, gpu: card, milk: milkJug, cash: cashBundle };
  const displays = new Map();

  // Settle each fruit onto the surface left by the last drop. Each sleeve
  // has its own repeatable sequence, so neither heap mirrors the other.
  function bananaHeap(seed) {
    const grid = new Float32Array(30 * 30);
    const cell = (v) => Math.max(0, Math.min(29, Math.floor(v / 3 + 15)));
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    return (pose, side) => {
      // A dropped banana rolls off a peak into a nearby low spot.
      let x = 0, z = 0, lowest = Infinity;
      for (let trial = 0; trial < 9; trial++) {
        const angle = random() * Math.PI * 2;
        const dist = Math.sqrt(random());
        const px = Math.cos(angle) * 35 * dist;
        const pz = Math.sin(angle) * 39 * dist;
        const score = grid[cell(px) + 30 * cell(pz)] + Math.hypot(px - side*5, pz + 4) * 0.95 + random()*4;
        if (score < lowest) { lowest = score; x = px; z = pz; }
      }
      const yaw = random() * Math.PI * 2, scale = 0.63 + random() * 0.24;
      const dx = Math.cos(yaw), dz = -Math.sin(yaw);
      const footprint = [];
      let support = 0;
      for (let step = -3; step <= 3; step++) {
        const t = step / 3;
        const offset = 10 * scale * t;
        const gx = x + dx * offset, gz = z + dz * offset;
        const k = cell(gx) + 30 * cell(gz);
        const sag = (1 - t*t) * 2.5;
        support += (grid[k] + sag) / 7;
        footprint.push([k, sag]);
      }
      for (const [k, sag] of footprint) grid[k] = Math.max(grid[k], support - sag + 4.5 * scale);
      pose.rotation.set((random()-0.5)*1.2, yaw, (random()-0.5)*1.45, "YXZ");
      pose.scale.setScalar(scale);
      pose.position.set(side*104+x, support + 4*scale, z);
    };
  }
  function display(key, quantity) {
    if (displays.has(key)) return displays.get(key);
    const count = key === "cash" ? Math.ceil(quantity / 100) : quantity;
    const group = new THREE.Group();
    const prototype = new THREE.Group();
    builds[key](prototype);
    const instances = prototype.children.map(part => {
      part.updateMatrix();
      const batch = new THREE.InstancedMesh(part.geometry, part.material, count);
      group.add(batch);
      return batch;
    });
    const heaps = [bananaHeap(193), bananaHeap(829)];
    const pose = new THREE.Object3D();
    const matrix = new THREE.Matrix4();
    const tint = new THREE.Color();
    for (let n = 0; n < count; n++) {
      const side = n % 2 ? 1 : -1;
      const index = Math.floor(n / 2);
      if (key === "cash") {
        const slot = index % 32, tier = Math.floor(index / 32);
        pose.position.set(side * (104 + (slot % 4 - 1.5) * 18.6), tier * 1.33,
          (Math.floor(slot / 4) - 3.5) * 8.45);
        pose.rotation.y = 0.026 * Math.sin(index * 17 + side);
        pose.scale.y = Math.min(100, quantity - n * 100) / 100;
      } else if (key === "gpu") {
        // Six short stacks per sleeve, with the fan faces pointing up.
        const stack = index % 6, level = Math.floor(index / 6);
        pose.position.set(side * (89 + (stack % 2) * 25), 3 + level * 3.4,
          (Math.floor(stack / 2) - 1) * 12);
        pose.rotation.set(-Math.PI / 2, 0, 0.025 * Math.sin(index));
        pose.scale.setScalar(0.63);
      } else if (key === "milk") {
        pose.position.set(side * (104 + (index % 4 - 1.5) * 15), 0.3, (Math.floor(index / 4) - 1.5) * 14);
        pose.rotation.set(0, side * 0.18 + 0.12 * Math.sin(index), 0);
      } else {
        heaps[n % 2](pose, side);
      }
      pose.updateMatrix();
      instances.forEach((batch, i) => {
        batch.setMatrixAt(n, matrix.multiplyMatrices(pose.matrix, prototype.children[i].matrix));
      });
      if (key === "banana") {
        const shades = [0xffefae, 0xffffff, 0xffdf91, 0xe7efac];
        instances[0].setColorAt(n, tint.setHex(shades[index % shades.length]));
      }
    }
    // Shallow platforms on the sleeves support the wide piles.
    for (const side of [-1, 1]) {
      part(group, new THREE.BoxGeometry(key === "gpu" ? 52 : 78, 2.5, key === "gpu" ? 40 : 84),
        0x696963, side * 104, -1.5);
    }
    bar.add(group);
    displays.set(key, group);
    return group;
  }
  const picker = document.querySelector("#units");
  function update() {
    const key = picker.value;
    const [grams, label, digits] = units[key];
    const quantity = 285 * gramsPerPound / grams;
    const amount = quantity.toLocaleString("en-US", {maximumFractionDigits: digits});
    document.querySelector(".count").textContent = key === "cash"
      ? "≈ $" + (Math.round(quantity) * 100).toLocaleString("en-US")
      : (key === "lb" ? "" : "≈ ") + amount + " " + label;
    document.querySelector("#cash-note").hidden = key !== "cash";
    plates.visible = !builds[key];
    for (const group of displays.values()) group.visible = false;
    if (builds[key]) display(key, Math.round(quantity)).visible = true;
  }
  picker.addEventListener("change", update);
  update();
}
