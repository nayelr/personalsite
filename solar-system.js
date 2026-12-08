import * as T from "./music/vendor/three.module.min.js";

// Distances and radii are compressed separately to keep all eight planets legible.
export function addSolarSystem(globe, zoomHint) {
  const countryCount = document.getElementById("country-count");
  const planetCount = document.getElementById("planet-count");
  const galaxyCount = document.getElementById("galaxy-count");
  const scene = globe.scene();
  const camera = globe.camera();
  const controls = globe.controls();
  const system = new T.Group();
  const earthOrbit = 2300;
  system.position.x = -earthOrbit;
  scene.add(system);

  // Keep the Moon in Earth's frame even when the solar overview is hidden.
  const lunarSurface = new T.SphereGeometry(27, 192, 96);
  const lunarNormals = lunarSurface.attributes.normal;
  const uv = lunarSurface.attributes.uv;
  const normal = new T.Vector3();
  const sunlight = new T.Vector3(-1, .18, -.32).normalize();
  const lunarColors = new T.Float32BufferAttribute(new Float32Array(lunarNormals.count*3), 3);
  lunarSurface.setAttribute("color", lunarColors);
  function shadeMoon(pixels) {
    for (let i = 0; i < lunarNormals.count; i++) {
      normal.fromBufferAttribute(lunarNormals, i);
      let albedo = .55;
      if (pixels) {
        const x = Math.round(uv.getX(i)*(pixels.width-1));
        const y = Math.round((1-uv.getY(i))*(pixels.height-1));
        albedo = (pixels.data[(y*pixels.width+x)*4]/255)**1.6;
      }
      const light = albedo * (.035 + 1.35*Math.max(0, normal.dot(sunlight)));
      lunarColors.setXYZ(i, light, light, light);
    }
    lunarColors.needsUpdate = true;
  }
  shadeMoon();
  const lunarMap = new Image();
  lunarMap.crossOrigin = "anonymous";
  lunarMap.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(lunarMap, 0, 0, canvas.width, canvas.height);
    shadeMoon(ctx.getImageData(0, 0, canvas.width, canvas.height));
  };
  // LRO Wide Angle Camera color mosaic, NASA Scientific Visualization Studio, ID 4720.
  lunarMap.src = "./public/moon-lroc-2k.jpg";
  const moon = new T.Mesh(lunarSurface, new T.MeshBasicMaterial({vertexColors: true, transparent: true}));
  scene.add(moon);
  const orbitStart = performance.now();
  function orbitMoon() {
    const phase = (performance.now() - orbitStart) * .000055;
    moon.position.set(169*Math.cos(phase), 64*Math.cos(phase), 181*Math.sin(phase));
    requestAnimationFrame(orbitMoon);
  }
  orbitMoon();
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
  // A compact stellar bulge inside a broad, four-armed spiral disk.
  const galaxyRadius = 120000;
  const galacticCenter = -earthOrbit - galaxyRadius * .56;
  const positions = [], colors = [], sizes = [];
  const warm = new T.Color("#ffd4a0"), cool = new T.Color("#94baff");
  const tint = new T.Color();
  for (let i=0; i<32000; i++) {
    const core = i < 7000;
    const r = core ? random()**1.5 * .23 : .055 + random()**.95 * .94;
    const scatter = random()+random()+random()-1.5;
    const a = core ? random()*Math.PI*2 :
      (i%4)*Math.PI/2 + 1.55*Math.log(1+r*13) + scatter*(.34+.15*r);
    const height = (random()+random()+random()-1.5) * (core ? .07 : .014);
    positions.push(r*Math.cos(a)*galaxyRadius,height*galaxyRadius,r*Math.sin(a)*galaxyRadius*(core ? .62 : 1));
    tint.copy(warm).lerp(cool,core ? random()*.28 : .25+.75*random());
    colors.push(tint.r,tint.g,tint.b);
    sizes.push((core ? 1.6 : 1.1) + 3*random()**3);
  }
  const galaxyGeometry = new T.BufferGeometry();
  galaxyGeometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  galaxyGeometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  galaxyGeometry.setAttribute("starSize",new T.Float32BufferAttribute(sizes,1));
  const galaxyMaterial = new T.ShaderMaterial({
    uniforms:{reveal:{value:0},pixelScale:{value:1}},
    vertexColors:true, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`attribute float starSize; uniform float pixelScale; varying vec3 tint;
      void main(){vec4 eye=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(starSize*pixelScale/max(1.0,-eye.z),1.2,14.0); tint=color;}`,
    fragmentShader:`uniform float reveal; varying vec3 tint;
      void main(){vec2 p=gl_PointCoord*2.0-1.0; float d=dot(p,p);
      if(d>1.0) discard; gl_FragColor=vec4(tint,reveal*.55*exp(-3.5*d));}`
  });
  const galaxy = new T.Points(galaxyGeometry,galaxyMaterial);
  galaxy.position.x=galacticCenter;
  galaxy.rotation.x=.24;
  scene.add(galaxy);
  let solarViewDistance;


  const projected = new T.Vector3();
  let offset = 0;
  function update() {
    const distance = camera.position.distanceTo(controls.target);
    // Cap altitude-based control speeds at galactic distances.
    controls.zoomSpeed = 2.1;
    controls.rotateSpeed = Math.min(1, controls.rotateSpeed);
    // globe.gl can reset its clipping plane after the country geometry loads.
    const far = Math.max(280000, distance + galaxyRadius * 2);
    // Keep enough depth precision to separate land, borders, and ocean at every scale.
    // The small cap near Earth still permits close inspection of its surface.
    const near = Math.max(0.1, distance * 0.005);
    if (camera.near !== near || camera.far < far) {
      camera.near = near;
      camera.far = Math.max(camera.far, far);
      camera.updateProjectionMatrix();
    }
    // Translate camera and pivot together to keep zoom continuous in both directions.
    const galaxyBlend = T.MathUtils.smoothstep(distance,solarViewDistance,solarViewDistance*4);
    const next = -earthOrbit*T.MathUtils.smoothstep(distance,480,10500) + (galacticCenter+earthOrbit)*galaxyBlend;
    camera.position.x += next-offset;
    controls.target.x += next-offset;
    offset=next;
    sky.position.copy(camera.position);
    const lunarReveal = T.MathUtils.smoothstep(distance, 350, 420);
    moon.visible = lunarReveal > 0 && galaxyBlend === 0;
    moon.material.opacity = lunarReveal;
    system.visible = distance>530;
    galaxy.visible = galaxyBlend>0;
    galaxyMaterial.uniforms.reveal.value = galaxyBlend;
    const galaxyView = galaxyBlend>.12;
    overlay.hidden = !system.visible || galaxyView;
    zoomHint.hidden = system.visible;
    countryCount.hidden = system.visible;
    planetCount.hidden = !system.visible || galaxyView;
    galaxyCount.hidden = !galaxyView;
    if(overlay.hidden)return;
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
  }
  const baseFov = camera.fov;
  function resize(){
    // Preserve the initial Earth framing on narrow, tall screens.
    const aspect = innerWidth / innerHeight;
    camera.fov = T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(baseFov/2))/Math.min(1, aspect*.93)));
    camera.updateProjectionMatrix();
    solarViewDistance = 11600 / (Math.tan(T.MathUtils.degToRad(camera.fov/2))*Math.min(1.8,innerWidth/innerHeight));
    controls.maxDistance = solarViewDistance*17;
    galaxyMaterial.uniforms.pixelScale.value = controls.maxDistance * Math.min(devicePixelRatio,2);
    update();
  }
  controls.addEventListener("change",update);
  window.addEventListener("resize",resize);
  resize();
}
