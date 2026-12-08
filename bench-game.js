export function benchChallenge(THREE, rig, bar, mesh, canvas) {
  const button = document.querySelector("#try-rep");
  const message = document.querySelector("#rep-status");
  const meter = document.querySelector("#rep-meter");
  const fill = meter.firstElementChild;
  const rack = bar.position.clone();
  const hands = new THREE.Group();
  rig.add(hands);
  hands.visible = false;
  const skin = 0xbd896c;
  const sphere = new THREE.SphereGeometry(1, 22, 16);
  function oval(parent, color, x, y, z, rx, ry, rz) {
    const part = mesh(sphere, color, parent);
    part.position.set(x, y, z);
    part.scale.set(rx, ry, rz);
    return part;
  }
  const grips = [-1, 1].map(side => {
    const palm = new THREE.Group();
    hands.add(palm);
    oval(palm, skin, 0, -1.5, 0, 4.4, 2.3, 3);
    for (let i = 0; i < 4; i++) {
      oval(palm, skin, side * (i * 2 - 3), 0.4, 1.1, 1, 2.2 - i * 0.12, 1.6);
    }
    oval(palm, skin, -side * 3.2, -0.3, -1.4, 1.6, 1.6, 2.4);
    const forearm = mesh(new THREE.CylinderGeometry(2.8, 4.5, 1, 24), skin, hands);
    return { side, palm, forearm };
  });
  const up = new THREE.Vector3(0, 1, 0);
  const elbow = new THREE.Vector3(), direction = new THREE.Vector3();
  let state = "idle", progress = 0, started = 0, lastFrame = 0;
  let shown = 0, lastPoseTime = 0;
  function pose() {
    bar.position.set(0, 69 + 37*shown, -9 - 6*shown);
    for (const { side, palm, forearm } of grips) {
      palm.position.copy(bar.position);
      palm.position.x = side * 30;
      elbow.set(side * (42 - 10 * shown), bar.position.y - 27, bar.position.z + 8);
      direction.subVectors(palm.position, elbow);
      forearm.position.copy(elbow).addScaledVector(direction, 0.5);
      forearm.scale.y = direction.length();
      forearm.quaternion.setFromUnitVectors(up, direction.normalize());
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
    hands.visible = true;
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
    state = "idle"; hands.visible = false; bar.position.copy(rack);
    message.textContent = ""; meter.hidden = true; button.textContent = "try me";
  }
  window.addEventListener("keydown", e => { if (e.key === "Escape") reset(); });
  return {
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

