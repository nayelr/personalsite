import * as T from "./music/vendor/three.module.min.js";

// Distances and radii are compressed separately to keep all eight planets legible.
export function addSolarSystem(globe, zoomHint) {
  const countryCount = document.getElementById("country-count");
  const planetCount = document.getElementById("planet-count");
  const scene = globe.scene();
  const camera = globe.camera();
  const controls = globe.controls();
  const system = new T.Group();
  const earthOrbit = 2300;
  system.position.x = -earthOrbit;
  scene.add(system);

  const bodies = [
    ["mercury", 650, 42, 2.65, "#bcb2a6"],
    ["venus", 1340, 91, -1.52, "#deb17e"],
    ["earth", earthOrbit, 100, 0, "#81b7e1"],
    ["mars", 3240, 65, 1.45, "#c87956"],
    ["jupiter", 5000, 267, -2.5, "#c9a486"],
    ["saturn", 6600, 221, .79, "#e0c797"],
    ["uranus", 8250, 135, -1.05, "#9adad8"],
    ["neptune", 9800, 133, 2.92, "#688bf2"],
  ];

  const sun = new T.Mesh(new T.SphereGeometry(275,48,32),new T.MeshBasicMaterial({color:0xffdf91}));
  system.add(sun);

  const overlay = document.createElement("div");
  overlay.className = "planet-overlay";
  const glow = document.createElement("div");
  glow.className = "sun-glow";
  overlay.append(glow);
  document.body.append(overlay);
  const labels = [];
  function label(name,center,radius) {
    const element = document.createElement("span");
    element.textContent = name;
    overlay.append(element);
    labels.push({element,center,radius});
  }
  label("sun",sun.position,275);
  const orbitMaterial = new T.LineBasicMaterial({color:0x536881,transparent:true,opacity:.43});
  for (const [name,orbit,radius,angle,color] of bodies) {
    const path = Array.from({length:256},(_,i)=>{
      const a = i * Math.PI / 128;
      return new T.Vector3(orbit*Math.cos(a),0,orbit*Math.sin(a));
    });
    system.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(path),orbitMaterial));
    const center = new T.Vector3(orbit*Math.cos(angle),0,orbit*Math.sin(angle));
    if (name !== "earth") {
      const geometry = new T.SphereGeometry(radius,64,48);
      const normals = geometry.attributes.normal;
      const colors = [];
      const tint = new T.Color(color);
      const light = center.clone().negate().normalize();
      const normal = new T.Vector3();
      for(let i=0;i<normals.count;i++){
        normal.fromBufferAttribute(normals,i);
        const band = name === "jupiter" || name === "saturn"
          ? .91 + .09*Math.sin(normal.y*32 + .7*Math.sin(normal.x*5)) : 1;
        const shade = (.25 + .75*Math.max(0,normal.dot(light))) * band;
        colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
      }
      geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      const planet = new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true}));
      planet.position.copy(center); system.add(planet);
      if(name === "saturn"){
        for(const [inner,outer] of [[1.24,1.62],[1.69,2.04]]){
          const ring = new T.Mesh(new T.RingGeometry(radius*inner,radius*outer,96),
            new T.MeshBasicMaterial({color:0xd8c59e,side:T.DoubleSide,transparent:true,opacity:.78}));
          ring.rotation.x = -1.15; ring.rotation.y = .23; planet.add(ring);
        }
      }
    }
    label(name,center,radius);
  }

  const stars = [];
  let seed = 4183;
  function random() { seed = (1664525*seed + 1013904223) >>> 0; return seed/4294967296; }
  for(let i=0;i<5400;i++){
    const y = random()*2-1, a = random()*Math.PI*2, r=Math.sqrt(1-y*y);
    stars.push(r*Math.cos(a),y,r*Math.sin(a));
  }
  const starGeometry = new T.BufferGeometry();
  starGeometry.setAttribute("position",new T.Float32BufferAttribute(stars,3));
  const sky = new T.Points(starGeometry,new T.PointsMaterial({
    size:1.45,sizeAttenuation:false,color:0xb0c7e3,transparent:true,opacity:.7,depthWrite:false
  }));
  sky.scale.setScalar(120000); scene.add(sky);
  camera.far = 280000; camera.updateProjectionMatrix();
  const projected = new T.Vector3();
  let offset = 0;
  function update() {
    const distance = camera.position.distanceTo(controls.target);
    // Translate camera and pivot together to keep zoom continuous in both directions.
    const next = -earthOrbit*T.MathUtils.smoothstep(distance,480,10500);
    camera.position.x += next-offset;
    controls.target.x += next-offset;
    offset=next;
    sky.position.copy(camera.position);
    system.visible = distance>530;
    overlay.hidden = !system.visible;
    zoomHint.hidden = system.visible;
    countryCount.hidden = system.visible;
    planetCount.hidden = !system.visible;
    if(!system.visible)return;
    camera.updateMatrixWorld();
    const focal = innerHeight / (2*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
    const occupied = [];
    for(const {element,center,radius} of labels){
      projected.copy(center).add(system.position).applyMatrix4(camera.matrixWorldInverse);
      const radiusPx = focal * radius / -projected.z;
      projected.applyMatrix4(camera.projectionMatrix);
      const x=(projected.x+1)*innerWidth/2, y=(1-projected.y)*innerHeight/2;
      const onScreen = projected.z > -1 && projected.z < 1 && x>0 && x<innerWidth && y>0 && y<innerHeight;
      if(center===sun.position){
        glow.hidden=!onScreen;
        glow.style.cssText = 'left:'+x+'px;top:'+y+'px;width:'+radiusPx*7+'px;height:'+radiusPx*7+'px';
      }
      const top=y+radiusPx+4;
      element.hidden = !onScreen || distance<2000 || occupied.some(p=>Math.abs(p.x-x)<51 && Math.abs(p.y-top)<16);
      if(!element.hidden){
        element.style.left=x+'px'; element.style.top=top+'px';
        occupied.push({x,y:top});
      }
    }
  }  function resize(){
    controls.maxDistance = 11600 / (Math.tan(T.MathUtils.degToRad(camera.fov/2))*Math.min(1.8,innerWidth/innerHeight));
    update();
  }
  controls.addEventListener("change",update);
  window.addEventListener("resize",resize);
  resize();
}
