// TV studio: curved LED wall with animated graphics and event branding, anchor desk, floor and lights.
import * as THREE from 'three';

function textCanvas(SCRIPT) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.font = '600 26px Jakarta, sans-serif';
  g.letterSpacing = '12px';
  g.fillText('GURU GOBIND SINGH POLYTECHNIC · NASHIK  —  DEPARTMENT OF CIVIL ENGINEERING', 1024, 250);
  g.font = '700 58px Cinzel, serif';
  g.letterSpacing = '9px';
  g.fillText('MSBTE CIVIL ENGINEERING QUIZ COMPETITION', 1024, 322);
  g.font = '300 28px Jakarta, sans-serif';
  g.letterSpacing = '16px';
  g.fillText('INAUGURATION CEREMONY', 1024, 372);
  return c;
}

export function buildStudio(scene, SCRIPT) {
  const S = {};
  // LED wall: procedural animated backdrop + branding text
  const tex = new THREE.CanvasTexture(textCanvas(SCRIPT));
  tex.colorSpace = THREE.SRGBColorSpace;
  const wallMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uText: { value: tex }, uPulse: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uT, uPulse; uniform sampler2D uText; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5453); }
      void main(){
        vec2 uv = vUv;
        vec3 deep = vec3(0.005, 0.015, 0.05), blue = vec3(0.02, 0.08, 0.22), cyan = vec3(0.15, 0.75, 1.0), gold = vec3(1.0, 0.72, 0.32);
        float g = smoothstep(0.0, 1.0, 1.0 - abs(uv.y - 0.55) * 1.6);
        vec3 c = mix(deep, blue, g * 0.8);
        // flowing diagonal light bands
        float band = sin((uv.x * 6.0 + uv.y * 2.5) - uT * 0.35) * 0.5 + 0.5;
        c += cyan * pow(band, 24.0) * 0.12;
        // blueprint grid
        vec2 gr = abs(fract(uv * vec2(48.0, 24.0)) - 0.5);
        c += cyan * smoothstep(0.48, 0.5, max(gr.x, gr.y)) * 0.035;
        // rising particles
        vec2 q = vec2(uv.x * 260.0, uv.y * 130.0 - uT * 2.0);
        vec2 cell = floor(q);
        float sp = step(0.992, hash(cell)) * smoothstep(0.35, 0.0, length(fract(q) - 0.5));
        c += mix(cyan, gold, hash(cell + 3.0)) * sp * 0.6;
        // light sweep across the branding
        vec4 t = texture2D(uText, vec2(1.0 - uv.x, uv.y));
        float sweep = smoothstep(0.08, 0.0, abs((1.0 - uv.x) - fract(uT * 0.06) * 1.6 + 0.3));
        c = mix(c, mix(vec3(1.0, 0.93, 0.8), gold, 0.35) * (1.0 + sweep * 0.8), t.a * 0.92);
        // horizon glow behind the desk
        c += cyan * smoothstep(0.42, 0.0, abs(uv.y - 0.12)) * 0.07 * (1.0 + uPulse);
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 15, 96, 1, true, Math.PI - 0.62, 1.24), wallMat);
  wall.position.set(0, 2.0, 18);
  wall.material.side = THREE.BackSide;
  scene.add(wall);
  S.wallMat = wallMat;

  // vertical light pillars at the sides
  const pillarMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x56d8ff).multiplyScalar(1.6) });
  for (const x of [-11.5, -9.5, 9.5, 11.5]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 11, 0.12), pillarMat);
    p.position.set(x, 1.2, -6.5 + Math.abs(x) * 0.25);
    scene.add(p);
  }

  // floor
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ color: 0x070b14, roughness: 0.3, metalness: 0.6 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -7.5;
  floor.receiveShadow = true;
  scene.add(floor);

  // anchor desk: curved glossy front panel, top surface, glowing edge strip and front branding
  const desk = new THREE.Group();
  const deskMat = new THREE.MeshPhysicalMaterial({ color: 0x0e1a33, roughness: 0.25, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 });
  const front = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 3.1, 64, 1, true, -0.5, 1.0), deskMat);
  front.rotation.y = 0;
  front.position.set(0, -5.95, -6.0);
  desk.add(front);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(9.15, 9.15, 0.16, 64, 1, false, -0.5, 1.0), new THREE.MeshPhysicalMaterial({ color: 0x9aa6b8, roughness: 0.32, clearcoat: 0.6 }));
  top.position.set(0, -4.4, -6.0);
  top.scale.set(1, 1, 1);
  desk.add(top);
  const strip = new THREE.Mesh(new THREE.TorusGeometry(9.02, 0.035, 6, 96, 1.0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x45dcff).multiplyScalar(2.2) }));
  strip.rotation.x = Math.PI / 2;
  strip.rotation.z = -Math.PI / 2 - 0.5;
  strip.position.set(0, -4.53, -6.0);
  desk.add(strip);
  S.strip = strip;
  // front branding panel
  const bc = document.createElement('canvas');
  bc.width = 1024;
  bc.height = 256;
  const bg = bc.getContext('2d');
  bg.textAlign = 'center';
  bg.fillStyle = '#ffd99a';
  bg.font = '700 86px Cinzel, serif';
  bg.letterSpacing = '18px';
  bg.fillText(SCRIPT.name, 512, 120);
  bg.fillStyle = '#9feeff';
  bg.font = '300 34px Jakarta, sans-serif';
  bg.letterSpacing = '16px';
  bg.fillText(SCRIPT.subtitle, 512, 190);
  const btex = new THREE.CanvasTexture(bc);
  btex.colorSpace = THREE.SRGBColorSpace;
  const brand = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: btex, transparent: true, color: new THREE.Color(1.4, 1.4, 1.4) }));
  brand.position.set(0, -5.85, 3.02);
  desk.add(brand);
  desk.traverse((m) => { if (m.isMesh) { m.receiveShadow = true; m.castShadow = true; } });
  scene.add(desk);
  // props on the desk: a tablet and papers
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.9), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.6 }));
  tablet.position.set(2.6, -4.3, 2.2);
  tablet.rotation.y = -0.25;
  scene.add(tablet);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.75), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3fa8ff).multiplyScalar(0.9) }));
  screen.rotation.x = -Math.PI / 2;
  screen.position.set(2.6, -4.27, 2.2);
  screen.rotation.z = 0.25;
  scene.add(screen);
  const paper = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 1.4), new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.9 }));
  paper.position.set(-2.7, -4.31, 2.1);
  paper.rotation.y = 0.18;
  scene.add(paper);

  // broadcast lighting: soft key, fill, two rims, hair light, wall wash
  const hemi = new THREE.HemisphereLight(0x8fb8ff, 0x10141c, 0.55);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff0e2, 2.4);
  key.position.set(-6, 7, 12);
  key.target.position.set(0, -0.5, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xcfe0ff, 0.8);
  fill.position.set(7, 2, 10);
  scene.add(fill);
  for (const [x, c] of [[-5, 0x6fd2ff], [5, 0xffc27a]]) {
    const rim = new THREE.SpotLight(c, 160, 0, 0.5, 0.6, 2);
    rim.position.set(x, 6, -6);
    rim.target.position.set(0, 0, 0);
    scene.add(rim, rim.target);
  }
  const hair = new THREE.SpotLight(0xffffff, 90, 0, 0.35, 0.7, 2);
  hair.position.set(0, 10, -3);
  hair.target.position.set(0, 0.5, 0);
  scene.add(hair, hair.target);
  scene.fog = new THREE.Fog(0x050a16, 25, 60);
  scene.background = new THREE.Color(0x030712);

  S.update = (t, level) => {
    wallMat.uniforms.uT.value = t;
    wallMat.uniforms.uPulse.value = level;
    strip.material.color.setRGB(0.27, 0.86, 1).multiplyScalar(1.8 + level * 0.8 + Math.sin(t * 1.5) * 0.15);
  };
  return S;
}
