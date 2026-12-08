export function benchChallenge(THREE, rig, bar, mesh, canvas) {
  const button = document.querySelector("#try-rep");
  const message = document.querySelector("#rep-status");
  const meter = document.querySelector("#rep-meter");
  const fill = meter.firstElementChild;
  const rack = bar.position.clone();
  const figure = new THREE.Group();
  rig.add(figure);
  figure.visible = false;
  const shirt = 0x516981, shorts = 0x393a40, skin = 0xbb896e;
  const up = new THREE.Vector3(0, 1, 0);
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  function oval(x, y, z, rx, ry, rz, color) {
    const part = mesh(new THREE.SphereGeometry(1, 20, 14), color, figure);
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
    const part = mesh(new THREE.CylinderGeometry(radius, radius, 1, 14), color, figure);
    place(part, a, b);
    return part;
  }
  oval(0, 58, -28, 8, 9, 10, skin);
  oval(0, 56, -32, 8.4, 8.5, 7.5, shorts);
  oval(0, 57, 1, 15, 9, 24, shirt);
  oval(0, 55, 27, 13, 7, 13, shorts);
  const arms = [-1, 1].map(side => {
    const hip = vec(side*8, 55, 27), knee = vec(side*20, 48, 58), foot = vec(side*24, 6, 52);
    limb(hip, knee, 6, shorts);
    limb(knee, foot, 4.5, skin);
    oval(foot.x, 4, 57, 6, 4, 10, shorts);
    const shoulder = vec(side*12, 59, -10);
    const elbow = vec(side*29, 53, -3), wrist = vec(side*31, 69, -9);
    return { side, shoulder, upper: limb(shoulder, elbow, 4.2, shirt),
      fore: limb(elbow, wrist, 3.3, skin), joint: oval(0,0,0,3.8,3.8,3.8,skin),
      hand: oval(0,0,0,3.8,3.5,3.8,skin) };
  });
  let state = "idle", progress = 0, started = 0, lastFrame = 0;
  function pose() {
    bar.position.set(0, 69 + 37*progress, -9 - 6*progress);
    for (const arm of arms) {
      const wrist = vec(arm.side*31, bar.position.y, bar.position.z);
      const axis = wrist.clone().sub(arm.shoulder);
      const length = axis.length();
      axis.normalize();
      const bend = vec(arm.side, -0.5, 0.7);
      bend.addScaledVector(axis, -bend.dot(axis)).normalize();
      const elbow = arm.shoulder.clone().lerp(wrist, 0.5)
        .addScaledVector(bend, Math.sqrt(Math.max(0, 26*26-length*length/4)));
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
    progress = Math.min(1, progress + 0.095);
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
      progress = Math.max(0, progress - (now-lastFrame)*0.00017);
      lastFrame = now;
      pose();
      if (now-started > 7000) finish(false);
    }
  };
}

