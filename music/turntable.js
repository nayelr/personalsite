import * as THREE from "./vendor/three.module.min.js";

import { playback as audio } from "./playback.js";

const stage = document.getElementById("stage");

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera();
camera.position.set(.6, 8, 4.6);
camera.lookAt(0, 0, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.append(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xfff8e9, 0x928271, 2));
const key = new THREE.DirectionalLight(0xfff3df, 3);
key.position.set(-3, 7, 3);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.normalBias = .012;
key.shadow.camera.left = key.shadow.camera.bottom = -5;
key.shadow.camera.right = key.shadow.camera.top = 5;
scene.add(key);

function surface(color, metalness = 0, roughness = .5) {
  return new THREE.MeshStandardMaterial({color, metalness, roughness});
}
function part(shape, material, x, y, z, parent = scene) {
  const mesh = new THREE.Mesh(shape, material);
  mesh.position.set(x,y,z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function disc(radius, height, material, x, y, z, parent) {
  return part(new THREE.CylinderGeometry(radius,radius,height,128),material,x,y,z,parent);
}
function texture(draw) {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  draw(c.getContext("2d"));
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return map;
}

const walnut = surface(0xffffff);
walnut.map = texture(ctx => {
  ctx.fillStyle = "#835338"; ctx.fillRect(0,0,1024,1024);
  for(let i=0;i<1800;i++) {
    const y=Math.random()*1024;
    ctx.strokeStyle = i%3 ? "rgba(46,21,8,.10)" : "rgba(253,205,143,.17)";
    ctx.beginPath(); ctx.moveTo(0,y);
    ctx.bezierCurveTo(310,y+8*Math.sin(y/67),550,y-18*Math.cos(y/71),1024,y+6);
    ctx.stroke();
  }
});
const dark = surface(0x242322);
const silver = surface(0xc8cac8,.64,.25);
const deck = new THREE.BoxGeometry(5.4,.38,3.85);
part(deck,walnut,0,.12,0);
part(new THREE.BoxGeometry(5.25,.09,3.69),dark,0,-.105,0);
const ground=part(new THREE.PlaneGeometry(30,30),new THREE.ShadowMaterial({opacity:.16}),0,-.17,0);
ground.rotation.x=-Math.PI/2; ground.castShadow=false;
const cx=-.64;
disc(1.66,.13,silver,cx,.38,0);
disc(1.63,.07,dark,cx,.47,0);
const vinyl = new THREE.Group();
vinyl.position.set(cx,.515,0);scene.add(vinyl);
disc(1.59,.035,surface(0x161619),0,0,0,vinyl);
const pressing = texture(ctx=>{
  ctx.fillStyle="#19191d";ctx.fillRect(0,0,1024,1024);
  for(let r=165;r<512;r+=2.6){
    ctx.strokeStyle=r%11<4?"#414045":"#2c2c31";
    ctx.beginPath();ctx.arc(512,512,r,0,Math.PI*2);ctx.stroke();
  }
  const sheen=ctx.createConicGradient(0,512,512);
  for(const [p,c] of [[0,"#ffffff00"],[.15,"#dad7cf30"],[.28,"#ffffff00"],[.51,"#ffffff00"],[.66,"#dad7cf25"],[.8,"#ffffff00"],[1,"#ffffff00"]])sheen.addColorStop(p,c);
  ctx.fillStyle=sheen;ctx.fillRect(0,0,1024,1024);
});
function updateLabel() {
  const ctx = pressing.image.getContext("2d");
  ctx.fillStyle="#b6c7c2";ctx.beginPath();ctx.arc(512,512,158,0,Math.PI*2);ctx.fill();
  ctx.textAlign="center";ctx.fillStyle="#26332f";ctx.font="italic 42px Georgia";
  ctx.fillText(document.querySelector("h1").textContent,512,477,260);
  ctx.font="22px Georgia";ctx.fillText("frank ocean",512,574);
  pressing.needsUpdate = true;
}
updateLabel();
window.addEventListener("songchange", updateLabel);
const face=part(new THREE.CircleGeometry(1.59,160),new THREE.MeshStandardMaterial({map:pressing,roughness:.4}),0,.019,0,vinyl);
face.rotation.x=-Math.PI/2;
disc(.045,.11,silver,cx,.56,0);
const arm = new THREE.Group();arm.position.set(1.65,.67,-1.1);scene.add(arm);
disc(.29,.18,dark,arm.position.x,.41,arm.position.z);
disc(.21,.22,silver,arm.position.x,.58,arm.position.z);
function rod(from,to,r,mat,parent){
  const a=new THREE.Vector3(...from), b=new THREE.Vector3(...to);
  const dir=b.clone().sub(a);
  const m=part(new THREE.CylinderGeometry(r,r,dir.length(),24),mat,0,0,0,parent);
  m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
}
rod([0,.09,-.42],[0,.09,.08],.13,dark,arm);
rod([0,.09,0],[0,.06,1.65],.045,silver,arm);
rod([0,.06,1.65],[-.18,.02,1.98],.045,silver,arm);
const cartridge=part(new THREE.BoxGeometry(.17,.13,.34),dark,-.2,0,2.02,arm);
cartridge.rotation.y=-.42;
const dial = disc(.23,.14,silver,2.12,.39,1.32);
// An invisible target gives the small dial a comfortable tap area on phones.
const dialTarget = part(new THREE.SphereGeometry(.42,16,12),
  new THREE.MeshBasicMaterial({visible:false}),dial.position.x,dial.position.y,dial.position.z);
const pointer = new THREE.Vector2();
const ray = new THREE.Raycaster();
const canvas = renderer.domElement;
canvas.style.touchAction = "none";
const outerAngle = -.4;
const innerAngle = -.99;
arm.rotation.y = outerAngle;
const needleTarget = part(new THREE.SphereGeometry(.25,16,12),
  new THREE.MeshBasicMaterial({visible:false}),-.2,0,2.02,arm);
const armPlane = new THREE.Plane(new THREE.Vector3(0,1,0),-arm.position.y);
const intersection = new THREE.Vector3();
let drag = null;
let ignoreClick = false;

function updateRay(event) {
  const bounds = canvas.getBoundingClientRect();
  pointer.set(((event.clientX-bounds.left)/bounds.width)*2-1,1-((event.clientY-bounds.top)/bounds.height)*2);
  ray.setFromCamera(pointer,camera);
}
function controlAt(event) {
  updateRay(event);
  const hit = ray.intersectObjects([arm, face, dialTarget],true)[0];
  if (!hit) return;
  if (hit.object === face) return "toggle";
  if (hit.object === dialTarget) return "next";
  return "needle";
}
function pointerAngle() {
  ray.ray.intersectPlane(armPlane,intersection);
  return Math.atan2(intersection.x-arm.position.x,intersection.z-arm.position.z);
}
function dragAngle(event) {
  updateRay(event);
  return THREE.MathUtils.clamp(pointerAngle()+drag.offset,innerAngle,outerAngle);
}
canvas.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  ignoreClick = false;
  if (controlAt(event) !== "needle" || !audio.duration) return;
  drag = {id:event.pointerId, offset:arm.rotation.y-pointerAngle(), src:audio.currentSrc};
  ignoreClick = true;
  canvas.setPointerCapture(event.pointerId);
  canvas.style.cursor = "grabbing";
});
canvas.addEventListener("pointermove", event => {
  if (drag?.id === event.pointerId) {
    arm.rotation.y = dragAngle(event);
  } else if (!drag && event.pointerType === "mouse") {
    const target = controlAt(event);
    canvas.style.cursor = target === "needle" ? "grab" : target ? "pointer" : "";
  }
});
canvas.addEventListener("pointerup", event => {
  if (drag?.id !== event.pointerId) return;
  if (drag.src === audio.currentSrc && audio.duration > 0) {
    arm.rotation.y = dragAngle(event);
    const fraction = (arm.rotation.y-outerAngle)/(innerAngle-outerAngle);
    audio.seek(fraction*Math.max(0,audio.duration-.1));
  }
  canvas.releasePointerCapture(event.pointerId);
});
canvas.addEventListener("lostpointercapture", () => {
  drag = null;
  canvas.style.cursor = "";
});
canvas.addEventListener("click", event => {
  if (ignoreClick) return;
  const control = controlAt(event);
  if (control === "toggle") audio.toggle();
  if (control === "next") audio.next();
});
stage.addEventListener("keydown", event => {
  if (event.code !== "Space" && event.key !== "ArrowRight") return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.code === "Space") audio.toggle(); else audio.next();
});
disc(.045,.018,surface(0xb25b32),1.83,.326,1.38);
function resize(){
  const w=stage.clientWidth,h=stage.clientHeight,aspect=w/h;
  const half=Math.max(2.19,3.12/aspect);
  camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;
  camera.near=.1;camera.far=50;camera.updateProjectionMatrix();
  renderer.setSize(w,h,false);
}
new ResizeObserver(resize).observe(stage);resize();
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
let last=performance.now(), speed=0;
renderer.setAnimationLoop(now=>{
  const dt=Math.min((now-last)/1000,.06);last=now;
  const playing=audio.playing;
  speed=THREE.MathUtils.damp(speed,playing?3.49:0,3,dt);
  if(!reduced.matches)vinyl.rotation.y-=speed*dt;
  if (!drag) {
    const progress = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime/audio.duration : 0;
    arm.rotation.y = THREE.MathUtils.lerp(outerAngle,innerAngle,progress);
  }
  renderer.render(scene,camera);
});
