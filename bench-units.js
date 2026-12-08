import * as THREE from "./music/vendor/three.module.min.js";

// The readout and the number of objects on the bar use the same total mass.
export function installBenchUnits(bar, plates) {
  const gramsPerPound = 453.59237;
  const units = {
    lb: [gramsPerPound, "lbs", 0, ""],
    kg: [1000, "kg", 1, ""],
    banana: [118, "bananas", 0, "118 g per medium peeled banana"],
    gpu: [1826, "RTX 5090s", 1, "1.826 kg per Founders Edition card"],
    feather: [0.1, "feathers", 0, "0.1 g each · one plume represents 1,000 feathers"]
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
  function plume(group) {
    const vane = new THREE.Shape();
    vane.moveTo(0, -14);
    vane.bezierCurveTo(-8, -10, -8, 1, -5, 8);
    vane.lineTo(-3.4, 6.8);
    vane.quadraticCurveTo(-4, 12, 2, 18);
    vane.bezierCurveTo(11, 7, 9, -8, 0, -14);
    part(group, new THREE.ExtrudeGeometry(vane, {depth: 0.6, bevelEnabled: false}), 0xf7f2de);
    for (let i = 0; i < 6; i++) {
      const y = -9 + i * 3.4;
      for (const side of [-1, 1]) {
        const barb = part(group, new THREE.BoxGeometry(0.3, 6, 0.4), 0xcabf9e, side*2.1, y+2, 0.8);
        barb.rotation.z = -side * 0.72;
      }
    }
    part(group, new THREE.CylinderGeometry(0.15, 0.55, 31, 6), 0xaf936a, 0, -2, 0.9);
  }
  const builds = { banana: fruit, gpu: card, feather: plume };
  const displays = new Map();
  // Fill a broad bottom layer first and progressively narrow each tier.
  // A sunflower spiral packs each tier without a visible square grid.
  function pilePose(object, index, sideCount, side, feather) {
    const tiers = feather ? 17 : 14;
    const layer = Math.floor(tiers * (1 - Math.cbrt(1 - index / sideCount)));
    const boundary = tier => Math.ceil(sideCount * (1 - (1 - tier / tiers) ** 3) - 1e-8);
    const first = boundary(layer);
    const capacity = Math.max(1, boundary(layer + 1) - first);
    const fraction = Math.sqrt((index - first + 0.5) / capacity);
    const angle = (index - first) * 2.399963 + layer * 0.83;
    const radius = fraction * (1 - layer / tiers);
    const noise = Math.sin(index * 47.31 + layer * 3.72);
    object.position.set(side * (104 + 34 * radius * Math.cos(angle)),
      2 + layer * (feather ? 4.5 : 3.1) + noise * 0.65, 38 * radius * Math.sin(angle));
    if (feather) {
      object.scale.setScalar(0.53);
      object.rotation.set(0.85 + noise * 0.55, angle, noise * 0.75);
    } else {
      object.scale.setScalar(0.39 + 0.035 * noise);
      object.rotation.set(noise * 0.68, angle + noise * 0.85, noise * 0.72);
    }
  }
  function display(key, count) {
    if (displays.has(key)) return displays.get(key);
    const group = new THREE.Group();
    const prototype = new THREE.Group();
    builds[key](prototype);
    const instances = prototype.children.map(part => {
      part.updateMatrix();
      const batch = new THREE.InstancedMesh(part.geometry, part.material, count);
      group.add(batch);
      return batch;
    });
    const pose = new THREE.Object3D();
    const matrix = new THREE.Matrix4();
    const tint = new THREE.Color();
    for (let n = 0; n < count; n++) {
      const side = n % 2 ? 1 : -1;
      const index = Math.floor(n / 2);
      if (key === "gpu") {
        // Six short stacks per sleeve, with the fan faces pointing up.
        const stack = index % 6, level = Math.floor(index / 6);
        pose.position.set(side * (89 + (stack % 2) * 25), 3 + level * 3.4,
          (Math.floor(stack / 2) - 1) * 12);
        pose.rotation.set(-Math.PI / 2, 0, 0.025 * Math.sin(index));
        pose.scale.setScalar(0.63);
      } else {
        pilePose(pose, index, Math.ceil((count - (side > 0 ? 1 : 0)) / 2), side, key === "feather");
      }
      pose.updateMatrix();
      instances.forEach((batch, i) => {
        batch.setMatrixAt(n, matrix.multiplyMatrices(pose.matrix, prototype.children[i].matrix));
      });
      if (key !== "gpu") {
        const shades = key === "banana" ? [0xffefae, 0xffffff, 0xffdf91, 0xe7efac] :
          [0xf4e7d1, 0xffffff, 0xe2daca, 0xf4f3ea];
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
    const [grams, label, digits, note] = units[key];
    const quantity = 285 * gramsPerPound / grams;
    const amount = quantity.toLocaleString("en-US", {maximumFractionDigits: digits});
    document.querySelector(".count").textContent = (key === "lb" ? "" : "≈ ") + amount + " " + label;
    document.querySelector("#unit-note").textContent = note;
    plates.visible = !builds[key];
    for (const group of displays.values()) group.visible = false;
    if (builds[key]) display(key, Math.round(quantity / (key === "feather" ? 1000 : 1))).visible = true;
  }
  picker.addEventListener("change", update);
  update();
}
