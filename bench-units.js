import * as THREE from "./music/vendor/three.module.min.js";

// Bar attachments are illustrative. The readout represents the entire lift.
export function installBenchUnits(bar, plates) {
  const gramsPerPound = 453.59237;
  const units = {
    lb: [gramsPerPound, "lbs", 0, ""],
    kg: [1000, "kg", 1, ""],
    banana: [118, "bananas", 0, "118 g per medium peeled banana"],
    gpu: [1826, "RTX 5090s", 1, "1.826 kg per Founders Edition card"],
    feather: [0.1, "feathers", 0, "assuming 0.1 g per feather"]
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
    const geometry = new THREE.TubeGeometry(curve, 32, 1, 8, false);
    const pos = geometry.attributes.position;
    const point = new THREE.Vector3();
    for (let i = 0; i <= 32; i++) {
      const center = curve.getPointAt(i / 32);
      const radius = 0.45 + 3.55 * Math.sin(Math.PI * i / 32) ** 0.75;
      for (let j = 0; j <= 8; j++) {
        const k = i * 9 + j;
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
  function display(key) {
    if (displays.has(key)) return displays.get(key);
    const group = new THREE.Group();
    const prototype = new THREE.Group();
    builds[key](prototype);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const object = prototype.clone();
        object.position.set(side*(84 + i*5), (i-1)*3, (i-1)*5);
        object.rotation.set(0.12*i, side*(0.22+i*0.15), side*(i-1)*0.32);
        group.add(object);
      }
    }
    bar.add(group);
    displays.set(key, group);
    return group;
  }
  const picker = document.querySelector("#units");
  function update() {
    const key = picker.value;
    const [grams, label, digits, note] = units[key];
    const amount = (285 * gramsPerPound / grams).toLocaleString("en-US", {maximumFractionDigits: digits});
    document.querySelector(".count").textContent = (key === "lb" ? "" : "≈ ") + amount + " " + label;
    document.querySelector("#unit-note").textContent = note;
    plates.visible = !builds[key];
    for (const group of displays.values()) group.visible = false;
    if (builds[key]) display(key).visible = true;
  }
  picker.addEventListener("change", update);
  update();
}
