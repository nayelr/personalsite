export function benchChallenge(THREE, rig, bar, mesh, canvas) {
  const button = document.querySelector("#try-rep");
  const message = document.querySelector("#rep-status");
  const meter = document.querySelector("#rep-meter");
  const fill = meter.firstElementChild;
  const rack = bar.position.clone();
  const figure = new THREE.Group();
  rig.add(figure);
  figure.visible = false;
  const auburn = 0xd36b32, darkFur = 0x84391e, face = 0x47342d, cheek = 0x53403b, muzzle = 0x977768;
  const up = new THREE.Vector3(0, 1, 0);
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  function oval(x, y, z, rx, ry, rz, color, parent = figure) {
    const part = mesh(new THREE.SphereGeometry(1, 20, 14), color, parent);
    part.position.set(x, y, z);
    part.scale.set(rx, ry, rz);
    return part;
  }
  function place(segment, a, b) {
    const dir = b.clone().sub(a);
    segment.position.copy(a).addScaledVector(dir, 0.5);
    segment.scale.y = dir.length();
    segment.quaternion.setFromUnitVectors(up, dir.normalize());
  }
  function limb(a, b, radius, color) {
    const profile = [[0, -0.5], [0.76, -0.48], [1.05, -0.31], [1.12, -0.12],
      [1.02, 0.09], [0.8, 0.32], [0.69, 0.47], [0, 0.5]];
    const outline = profile.map(([width, height]) => new THREE.Vector2(width * radius, height));
    const part = mesh(new THREE.LatheGeometry(outline, 20), color, figure);
    place(part, a, b);
    return part;
  }
  // Each arm is one continuous surface. The coat shares its moving rings so
  // the long guard hairs follow the elbow through the entire press.
  function makeCoat(side, parent = figure) {
    const rings = 28, facets = 24;
    const samples = [], indices = [], colors = [];
    function vertex(t, angle, radius, color) {
      samples.push([t, Math.cos(angle) * radius, Math.sin(angle) * radius]);
      colors.push(color.r, color.g, color.b);
      return samples.length - 1;
    }
    const shade = new THREE.Color();
    for (let i = 0; i <= rings; i++) {
      for (let j = 0; j < facets; j++) {
        const t = i / rings, angle = j * 2 * Math.PI / facets;
        shade.setHex(0xb55a2e).lerp(new THREE.Color(0x815039), t * t);
        vertex(i, angle, 1, shade);
        if (i < rings) {
          const a = i * facets + j, b = i * facets + (j + 1) % facets;
          indices.push(a, b, a + facets, b, b + facets, a + facets);
        }
      }
    }
    // Stagger tapered, ridged locks in layers, with longer hair above the elbow.
    const palette = [0xaa5029, 0xbb6032, 0xca7040, 0xa24b28, 0xd07c49];
    for (let row = 1; row <= 11; row++) {
      for (let j = 0; j < 17; j++) {
        const seed = row * 127 + j * 43 + side * 5;
        const angle = (j + row * 0.47 + 0.17 * Math.sin(seed)) * Math.PI * 2 / 17;
        const t = row * 2 - 1;
        const length = row < 7 ? 4 + (seed % 3) : 3 + (seed % 2);
        shade.setHex(palette[seed % palette.length]);
        const root = vertex(t, angle, 0.97, shade);
        const left = vertex(t + 1, angle - 0.19, 1.04, shade);
        const ridge = vertex(t + 2, angle, 1.17, shade);
        const right = vertex(t + 1, angle + 0.19, 1.04, shade);
        const tip = vertex(t + length, angle + 0.12 * Math.sin(seed), 1.22, shade);
        indices.push(root, right, ridge, root, ridge, left, left, ridge, tip, ridge, right, tip);
      }
    }
    const geometry = new THREE.BufferGeometry();
    const positions = new THREE.Float32BufferAttribute(samples.length * 3, 3);
    geometry.setAttribute("position", positions);
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const coat = mesh(geometry, 0xffffff, parent);
    coat.material.vertexColors = true;
    coat.material.side = THREE.DoubleSide;
    coat.frustumCulled = false;
    const centers = Array.from({ length: rings + 1 }, () => vec(0, 0, 0));
    const U = centers.map(() => vec(0, 0, 0)), V = centers.map(() => vec(0, 0, 0));
    const tangent = vec(0, 0, 0), depth = vec(0, 0, 1);
    return function shape(start, elbow, end, widths, flatten = 0.9) {
      for (let i = 0; i <= rings; i++) {
        const t = i / rings;
        // Round the bend while keeping the wrist exactly at the bar.
        const blend = Math.abs(t - 0.5) < 0.14 ? (0.14 - Math.abs(t - 0.5)) ** 2 / 0.28 : 0;
        const a = Math.max(0, 1 - 2*t) + blend;
        const b = Math.max(0, 2*t - 1) + blend;
        centers[i].copy(start).multiplyScalar(a).addScaledVector(elbow, 1-a-b).addScaledVector(end, b);
      }
      for (let i = 0; i <= rings; i++) {
        tangent.subVectors(centers[Math.min(i+1,rings)], centers[Math.max(0,i-1)]).normalize();
        const u = i / rings * (widths.length - 1), k = Math.floor(u);
        const radius = THREE.MathUtils.lerp(widths[k], widths[Math.min(k+1,widths.length-1)], u-k);
        U[i].crossVectors(depth, tangent).normalize();
        V[i].crossVectors(tangent, U[i]).multiplyScalar(radius * flatten);
        U[i].multiplyScalar(radius);
      }
      samples.forEach(([i,x,y], n) => {
        const c = centers[i], u = U[i], v = V[i];
        positions.setXYZ(n,c.x+x*u.x+y*v.x,c.y+x*u.y+y*v.y,c.z+x*u.z+y*v.z);
      });
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
    };
  }
  // The face tilts toward the bar. Wide cheek pads frame a short, bare muzzle.
  const head = new THREE.Group();
  head.position.set(0, 63, -30);
  head.rotation.x = 0.78;
  head.scale.setScalar(1.18);
  figure.add(head);
  oval(0, 0, 0, 11, 11, 12, auburn, head);
  oval(0, 8, 1, 8, 4.8, 8, face, head);
  for (const side of [-1, 1]) {
    oval(side * 8.3, 7, 0, 6.3, 4.3, 8.7, cheek, head);
    oval(side * 3.1, 12, -1.6, 1.0, 0.9, 1.1, 0x211813, head);
    for (let i = 0; i < 3; i++) {
      const fringe = mesh(new THREE.ConeGeometry(2.8, 8, 7), i === 1 ? auburn : darkFur, head);
      fringe.position.set(side * (10.5 - i), 2, i * 3);
      fringe.rotation.x = 1.9;
      fringe.rotation.z = -side * 0.3;
    }
    // A copper ruff wraps the outside of each bare cheek flange.
    for (let i = 0; i < 5; i++) {
      const angle = i * 0.45 - 0.75;
      const lock = oval(side * (8 + 5.7 * Math.cos(angle)), 4.2,
        1 + 8.6 * Math.sin(angle), 2, 2.7, 4.1,
        i % 2 ? 0xb85324 : 0xce682e, head);
      lock.rotation.y = side * (0.32 + i * 0.12);
    }
    oval(side * 1.35, 14.95, 2.65, 0.63, 0.45, 0.65, 0x251d1a, head);
    const brow = oval(side * 3.2, 12, -3.6, 3.4, 1.1, 1.4, darkFur, head);
    brow.rotation.y = side * 0.12;
  }
  oval(0, 11.8, 3.6, 5.8, 3.1, 4.1, muzzle, head);
  oval(0, 14, 2.1, 3, 1.2, 1.8, face, head);
  oval(0, 4, 9, 6.8, 5.2, 5.2, darkFur, head);
  for (let i = -2; i <= 2; i++) {
    const beard = oval(i * 2.15, 5.6, 10.5 - Math.abs(i), 2.4, 2.8,
      6.5 - Math.abs(i), i % 2 ? darkFur : 0xa94c21, head);
    beard.rotation.y = i * 0.12;
  }
  oval(0, 57, 0, 18, 10, 21, auburn);
  oval(0, 56, 20, 13, 8, 16, darkFur);
  // A single instanced mesh carries the chest mantle and the facial fringe.
  // Sweep each lock to a fine, bent tip so the silhouette breaks into strands.
  function fringe(parent, locks) {
    const profile = [[0, 0], [0.72, 0.08], [1, 0.28], [0.78, 0.52],
      [0.48, 0.74], [0.17, 0.91], [0, 1]];
    const geometry = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 8);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i);
      pos.setZ(i, pos.getZ(i) * 0.62 + 0.66 * t * t);
    }
    geometry.computeVertexNormals();
    const hair = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial(), locks.length);
    const strand = new THREE.Object3D(), color = new THREE.Color();
    locks.forEach(([root, direction, width], i) => {
      strand.position.copy(root);
      strand.scale.set(width, direction.length(), width);
      strand.quaternion.setFromUnitVectors(up, direction.clone().normalize());
      strand.updateMatrix();
      hair.setMatrixAt(i, strand.matrix);
      hair.setColorAt(i, color.setHex([0xab5029, 0xbc6134, 0xcc7140, 0xb75b2f][i % 4]));
    });
    parent.add(hair);
  }
  const facialLocks = [], mantleLocks = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 21; i++) {
      const t = i / 20, angle = -1.15 + 2.65 * t;
      facialLocks.push([vec(side * (7.8 + 5.8 * Math.cos(angle)), 5 + Math.sin(i) * 0.7,
        8.7 * Math.sin(angle)), vec(side * (1.8 - 3.2*t), -1.5, 5.2 + 3*t), 1.35]);
    }
    for (let row = 0; row < 4; row++) {
      for (let j = 0; j < 12; j++) {
        const a = 0.1 + (j + 0.4 * (row % 2)) / 12 * 1.65;
        const z = -12 + row * 6;
        const section = Math.sqrt(1 - (z / 21) ** 2);
        mantleLocks.push([vec(side * 18 * section * Math.sin(a), 57 + 10 * section * Math.cos(a), z),
          vec(side * (2 + 2 * Math.sin(a)), -1.5 - 2 * Math.sin(a), 6 + Math.cos(j)), 1.9]);
      }
    }
  }
  fringe(head, facialLocks);
  fringe(figure, mantleLocks);
  const arms = [-1, 1].map(side => {
    const hip = vec(side * 8, 55, 26), knee = vec(side * 19, 38, 47), foot = vec(side * 23, 6, 43);
    limb(hip, knee, 6.8, auburn);
    limb(knee, foot, 4.5, darkFur);
    oval(foot.x, 4, 47, 5.5, 3.5, 8, face);
    oval(foot.x - side * 4.4, 3.2, 49, 2.2, 2, 3.5, face);
    const shoulder = vec(side * 15, 60, -10);
    oval(shoulder.x, shoulder.y, shoulder.z, 8, 7.5, 9, auburn);
    const hand = new THREE.Group();
    figure.add(hand);
    oval(0, -1.1, 0.8, 4.7, 2.9, 3.2, face, hand);
    for (const x of [-3, -1, 1, 3]) oval(x, 0.9, -1, 0.95, 2.0, 2.2, cheek, hand);
    const shape = makeCoat(side);
    return { side, shoulder, hand, shape };
  });
  let state = "idle", progress = 0, started = 0, lastFrame = 0;
  let shown = 0, lastPoseTime = 0;
  function pose() {
    bar.position.set(0, 69 + 37*shown, -9 - 6*shown);
    for (const arm of arms) {
      const wrist = vec(arm.side*36, bar.position.y, bar.position.z);
      const axis = wrist.clone().sub(arm.shoulder);
      const length = axis.length();
      axis.normalize();
      const bend = vec(arm.side, -0.5, 0.7);
      bend.addScaledVector(axis, -bend.dot(axis)).normalize();
      const elbow = arm.shoulder.clone().lerp(wrist, 0.5)
        .addScaledVector(bend, Math.sqrt(Math.max(0, 27*27-length*length/4)));
      arm.shape(arm.shoulder, elbow, wrist, [6.6, 7.5, 7, 5.8, 4.8, 5.6, 5.1, 3.7, 2.8]);
      arm.hand.position.copy(wrist);
    }
    fill.style.transform = "scaleX(" + progress + ")";
  }
  function finish(won) {
    state = "done";
    message.textContent = won ? "285 lbs. one clean rep." : "so close. give it another go.";
    button.textContent = "try again";
  }
  function push() {
    if (state !== "ready" && state !== "lifting") return;
    if (state === "ready") {
      state = "lifting";
      started = lastFrame = performance.now();
    }
    progress = Math.min(1, progress + 0.068);
    if (progress === 1) finish(true);
  }
  function start() {
    state = "ready";
    progress = shown = 0;
    lastPoseTime = performance.now();
    figure.visible = true;
    meter.hidden = false;
    button.textContent = "press";
    message.textContent = matchMedia("(pointer: coarse)").matches ? "tap fast to lift" : "tap space or click fast to lift";
    pose();
  }
  button.addEventListener("click", () => state === "idle" || state === "done" ? start() : push());
  canvas.addEventListener("pointerdown", e => { if (e.isPrimary && e.button === 0) push(); });
  window.addEventListener("keydown", e => {
    if (e.code !== "Space" || (state !== "ready" && state !== "lifting")) return;
    e.preventDefault();
    if (!e.repeat) push();
  });
  function reset() {
    state = "idle"; figure.visible = false; bar.position.copy(rack);
    message.textContent = ""; meter.hidden = true; button.textContent = "try me";
  }
  window.addEventListener("keydown", e => { if (e.key === "Escape") reset(); });
  return {
    get active() { return state !== "idle"; },
    update(now) {
      if (state === "idle") return;
      const elapsed = Math.max(0, now - lastPoseTime);
      lastPoseTime = now;
      if (Math.abs(progress - shown) > 0.0001) {
        shown += (progress - shown) * (1 - Math.exp(-elapsed / 65));
        pose();
      }
      if (state !== "lifting") return;
      progress = Math.max(0, progress - Math.max(0, now-lastFrame) * (0.00018 + 0.000065 * Math.sin(Math.PI * progress)));
      lastFrame = now;
      if (now-started > 6000) finish(false);
    }
  };
}

