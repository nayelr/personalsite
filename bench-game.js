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
  const arms = [-1, 1].map(side => {
    const hip = vec(side * 8, 55, 26), knee = vec(side * 19, 38, 47), foot = vec(side * 23, 6, 43);
    limb(hip, knee, 6.8, auburn);
    limb(knee, foot, 4.5, darkFur);
    oval(foot.x, 4, 47, 5.5, 3.5, 8, face);
    oval(foot.x - side * 4.4, 3.2, 49, 2.2, 2, 3.5, face);
    const shoulder = vec(side * 15, 60, -10);
    oval(shoulder.x, shoulder.y, shoulder.z, 8, 7.5, 9, auburn);
    for (let i = 0; i < 4; i++) {
      const mantle = oval(side * (14 + i * 1.3), 63 - i * 0.8, -7 + i,
        3.1, 4.5, 8 - i * 0.6, i % 2 ? 0xb95627 : 0xd57135);
      mantle.rotation.x = -0.32;
    }
    const elbow = vec(side * 29, 53, -3), wrist = vec(side * 36, 69, -9);
    const hand = new THREE.Group();
    figure.add(hand);
    oval(0, -1.1, 0.8, 4.7, 2.9, 3.2, face, hand);
    for (const x of [-3, -1, 1, 3]) oval(x, 0.9, -1, 0.95, 2.0, 2.2, cheek, hand);
    return {
      side, shoulder, hand,
      upper: limb(shoulder, elbow, 6, auburn),
      fore: limb(elbow, wrist, 4.8, darkFur),
      joint: oval(0, 0, 0, 6, 6, 6, auburn)
    };
  });
  let state = "idle", progress = 0, started = 0, lastFrame = 0;
  function pose() {
    bar.position.set(0, 69 + 37*progress, -9 - 6*progress);
    for (const arm of arms) {
      const wrist = vec(arm.side*36, bar.position.y, bar.position.z);
      const axis = wrist.clone().sub(arm.shoulder);
      const length = axis.length();
      axis.normalize();
      const bend = vec(arm.side, -0.5, 0.7);
      bend.addScaledVector(axis, -bend.dot(axis)).normalize();
      const elbow = arm.shoulder.clone().lerp(wrist, 0.5)
        .addScaledVector(bend, Math.sqrt(Math.max(0, 27*27-length*length/4)));
      place(arm.upper, arm.shoulder, elbow);
      place(arm.fore, elbow, wrist);
      arm.joint.position.copy(elbow);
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
    pose();
    if (progress === 1) finish(true);
  }
  function start() {
    state = "ready";
    progress = 0;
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
      if (state !== "lifting") return;
      progress = Math.max(0, progress - Math.max(0, now-lastFrame) * (0.00018 + 0.000065 * Math.sin(Math.PI * progress)));
      lastFrame = now;
      pose();
      if (now-started > 6000) finish(false);
    }
  };
}

