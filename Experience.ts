import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AudioEngine } from './AudioEngine';

const SNOISE_CHUNK = `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2  C = vec2(1.0/6.0, 1.0/3.0);
  const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3  ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_ );
  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
`;

export class Experience {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private audioEngine: AudioEngine;
  private reqId: number = 0;
  private currentTransition: number = 0;
  private targetTransition: number = 0;

  private composer: EffectComposer;

  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private monoliths: { group: THREE.Group, type: 'A' | 'B' | 'C', materials: THREE.MeshStandardMaterial[] }[] = [];
  
  private particlesMesh!: THREE.Points;
  private particlesMaterial!: THREE.ShaderMaterial;

  constructor(canvas: HTMLCanvasElement, audioEngine: AudioEngine) {
    this.canvas = canvas;
    this.audioEngine = audioEngine;

    // 1. Scene Initialization
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);
    this.scene.fog = new THREE.FogExp2(0x000000, 0.0015);

    // 2. Cosmic Scale PerspectiveCamera
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 20000);
    this.camera.position.set(0, 0, 120);

    // 3. Renderer Setup
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;

    const renderScene = new RenderPass(this.scene, this.camera);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.8, 0.5, 0.15);
    
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(renderScene);
    this.composer.addPass(bloomPass);

    // 4. Cinematic Lighting Attached to Camera
    this.keyLight = new THREE.DirectionalLight(0xffffff, 8.0);
    this.keyLight.position.set(200, 100, 200); 
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 3000;
    this.keyLight.shadow.camera.left = -500;
    this.keyLight.shadow.camera.right = 500;
    this.keyLight.shadow.camera.top = 500;
    this.keyLight.shadow.camera.bottom = -500;
    this.keyLight.shadow.bias = -0.002;
    this.camera.add(this.keyLight);
    
    // Ensure keylight constantly illuminates the path ahead
    this.keyLight.target.position.set(0, 0, -500); 
    this.camera.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x4466aa, 3.0);
    this.rimLight.position.set(-200, 0, -100);
    this.camera.add(this.rimLight);

    this.scene.add(this.camera);

    // 5. Spawn Passing Monoliths
    this.spawnMonolith(-500, 'A');
    this.spawnMonolith(-1500, 'B');
    this.spawnMonolith(-2500, 'C');

    // 6. Spawn Particle Swarm
    this.createParticles();

    this.onResize = this.onResize.bind(this);
    window.addEventListener('resize', this.onResize);
    this.onResize();

    this.reqId = requestAnimationFrame(this.tick.bind(this));
  }

  private patchMaterial(mat: THREE.MeshStandardMaterial, type: string) {
    mat.userData = {
      u_time: { value: 0 },
      u_audio: { value: 0 }
    };

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.u_time = mat.userData.u_time;
      shader.uniforms.u_audio = mat.userData.u_audio;

      shader.vertexShader = `
        uniform float u_time;
        uniform float u_audio;
        varying vec3 vInstWPos;
        ${SNOISE_CHUNK}
      ` + shader.vertexShader;

      let displace = '';
      if (type === 'A') {
        displace = `
          vec3 nDir = normalize(position);
          float timeSlow = u_time * 0.5;
          float noiseBase = snoise(position * 0.05 + timeSlow);
          float noiseHigh = snoise(position * 0.15 - timeSlow * 1.5);
          float audioSpike = clamp(u_audio * 2.0, 0.0, 1.0);
          float disp = noiseBase * 5.0 + noiseHigh * (12.0 * audioSpike);
          transformed += (nDir * disp);
        `;
      } else if (type === 'B') {
        displace = `
          float jitterScale = clamp(u_audio * 1.5, 0.0, 1.0);
          float nScale = snoise(transformed * 0.05 + u_time * 2.0);
          transformed *= 1.0 + (nScale * jitterScale * 0.1);
        `;
      } else if (type === 'C') {
        displace = `
          float spike = clamp(u_audio * 1.5, 0.0, 1.0);
          float nScale = snoise(transformed * 0.02 - u_time * 1.0);
          transformed *= 1.0 + (nScale * spike * 0.4);
        `;
      }

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        ${displace}
        `
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        #include <project_vertex>
        #ifdef USE_INSTANCING
          vInstWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vInstWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif
        `
      );

      shader.fragmentShader = `
        uniform float u_time;
        uniform float u_audio;
        varying vec3 vInstWPos;
      ` + shader.fragmentShader;

      let fragInjection = '';
      if (type === 'A') {
        fragInjection = `
          vec3 viewDirA = normalize(cameraPosition - vInstWPos);
          float fresnelTermA = dot(viewDirA, normal);
          fresnelTermA = clamp(1.0 - fresnelTermA, 0.0, 1.0);
          fresnelTermA = pow(fresnelTermA, 3.0);
          vec3 deepVioletA = vec3(0.5, 0.0, 0.9);
          vec3 crimsonA = vec3(0.9, 0.0, 0.2);
          vec3 fresColorA = mix(deepVioletA, crimsonA, sin(u_time * 2.0 + vInstWPos.y * 0.01) * 0.5 + 0.5);
          float audioGlowA = clamp(u_audio * 2.0, 0.0, 1.0);
          gl_FragColor.rgb += fresColorA * fresnelTermA * (0.5 + audioGlowA * 6.0);
        `;
      } else if (type === 'C') {
        fragInjection = `
          float distC = length(vInstWPos.xy);
          float ringIndexC = floor(distC / 30.0);
          float flashMaskC = step(0.95, sin(ringIndexC * 15.0 - u_time * 12.0 + vInstWPos.z * 0.05));
          float spikeC = clamp(u_audio * 2.5, 0.0, 1.0);
          vec3 flashColorC = mix(vec3(0.0, 0.8, 1.0), vec3(1.0, 1.0, 1.0), spikeC);
          gl_FragColor.rgb += flashColorC * flashMaskC * (spikeC * 20.0);
        `;
      }

      if (fragInjection) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          #include <dithering_fragment>
          ${fragInjection}
          `
        );
      }
    };
  }

  private spawnMonolith(zPos: number, type: 'A' | 'B' | 'C') {
    const group = new THREE.Group();
    group.position.set(0, 0, zPos);
    const materials: THREE.MeshStandardMaterial[] = [];

    if (type === 'A') {
      // Type A: Chaos Anomaly - massive, heavily displaced, twisted TorusKnot with inner boiling core
      const geomOuter = new THREE.TorusKnotGeometry(40, 12, 512, 128);
      const geomInner = new THREE.IcosahedronGeometry(35, 128);

      const mat = new THREE.MeshStandardMaterial({
        color: 0x050510, 
        roughness: 0.1,
        metalness: 1.0,
        flatShading: false
      });
      this.patchMaterial(mat, 'A');
      materials.push(mat);

      const meshOuter = new THREE.Mesh(geomOuter, mat);
      meshOuter.castShadow = true;
      meshOuter.receiveShadow = true;
      group.add(meshOuter);

      const meshInner = new THREE.Mesh(geomInner, mat);
      meshInner.castShadow = true;
      meshInner.receiveShadow = true;
      group.add(meshInner);

    } else if (type === 'B') {
      // Type B: The Gateway - Colossal, brutalist archway intersecting boxes
      const mat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        roughness: 0.8,
        metalness: 0.2,
        flatShading: true
      });
      this.patchMaterial(mat, 'B');
      materials.push(mat);

      const geomBox = new THREE.BoxGeometry(30, 200, 40);
      const leftPillar = new THREE.Mesh(geomBox, mat);
      leftPillar.position.set(-80, 0, 0);
      leftPillar.castShadow = true; leftPillar.receiveShadow = true;
      
      const rightPillar = new THREE.Mesh(geomBox, mat);
      rightPillar.position.set(80, 0, 0);
      rightPillar.castShadow = true; rightPillar.receiveShadow = true;
      
      const topBeamGeometry = new THREE.BoxGeometry(240, 40, 40);
      const topBeam = new THREE.Mesh(topBeamGeometry, mat);
      topBeam.position.set(0, 100, 0);
      topBeam.castShadow = true; topBeam.receiveShadow = true;
      
      group.add(leftPillar, rightPillar, topBeam);
      
      for (let i = 0; i < 15; i++) {
        const floatBox = new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), mat);
        floatBox.position.set((Math.random() - 0.5) * 300, (Math.random() - 0.5) * 300, (Math.random() - 0.5) * 100);
        floatBox.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        floatBox.scale.setScalar(Math.random() * 2 + 0.5);
        floatBox.castShadow = true; floatBox.receiveShadow = true;
        group.add(floatBox);
      }

    } else if (type === 'C') {
      // Type C: The Mathematical Core - Fractured Dyson ring / massive cylindrical matrix
      const SHARDS = 5000;
      const geomShards = new THREE.BoxGeometry(2, 80, 10);
      
      const mat = new THREE.MeshStandardMaterial({
        color: 0x080a11,
        roughness: 0.3,
        metalness: 0.8
      });
      this.patchMaterial(mat, 'C');
      materials.push(mat);

      const iMesh = new THREE.InstancedMesh(geomShards, mat, SHARDS);
      iMesh.castShadow = true; iMesh.receiveShadow = true;
      
      const dummy = new THREE.Object3D();
      
      // Build massive matrix
      for (let i = 0; i < SHARDS; i++) {
        const layer = Math.floor(i / 500);
        const idxInLayer = i % 500;
        
        const radius = 250 + layer * 30;
        const angle = (idxInLayer / 500) * Math.PI * 2;
        
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        const z = (Math.random() - 0.5) * 600; // Deep Z spread
        
        dummy.position.set(x, y, z);
        
        dummy.rotation.set(0, 0, angle);
        dummy.rotation.x += (Math.random() - 0.5) * 0.3;
        dummy.rotation.y += (Math.random() - 0.5) * 0.3;
        
        const scaleY = 0.5 + Math.random() * 3.0;
        const scaleXZ = 0.5 + Math.random() * 1.5;
        dummy.scale.set(scaleXZ, scaleY, scaleXZ);
        
        dummy.updateMatrix();
        iMesh.setMatrixAt(i, dummy.matrix);
      }
      group.add(iMesh);
    }

    this.scene.add(group);
    this.monoliths.push({ group, type, materials });
  }

  private createParticles() {
    const particleCount = 100000;
    const pGeometry = new THREE.BufferGeometry();
    const pPositions = new Float32Array(particleCount * 3);
    const pRandoms = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
        pPositions[i * 3 + 0] = (Math.random() - 0.5) * 2000;
        pPositions[i * 3 + 1] = (Math.random() - 0.5) * 2000;
        pPositions[i * 3 + 2] = 200 - (Math.random() * 5200); 
        pRandoms[i] = Math.random();
    }
    pGeometry.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    pGeometry.setAttribute('aRandom', new THREE.BufferAttribute(pRandoms, 1));

    this.particlesMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: true, 
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib['fog'],
        {
          u_time: { value: 0 },
          u_bass: { value: 0 },
          u_mids: { value: 0 },
          u_treble: { value: 0 },
          u_cameraZ: { value: 0 },
        }
      ]),
      vertexShader: `
        uniform float u_time;
        uniform float u_bass;
        uniform float u_treble;
        
        attribute float aRandom;
        
        varying vec3 vColor;
        varying float vAlpha;
        
        #include <fog_pars_vertex>
        
        ${SNOISE_CHUNK}
        
        void main() {
            float orderFactor = smoothstep(-1500.0, -2500.0, position.z);
            
            vec3 chaosPos = position;
            float n1 = snoise(chaosPos * 0.003 + u_time * 0.1);
            float n2 = snoise(chaosPos * 0.005 - u_time * 0.2);
            float n3 = snoise(chaosPos * 0.004 + u_time * 0.15);
            float bassSpike = clamp(u_bass * 1.5, 0.0, 1.0);
            float pushRadius = 50.0 + 400.0 * bassSpike * aRandom;
            chaosPos.x += n1 * pushRadius;
            chaosPos.y += n2 * pushRadius;
            chaosPos.z += n3 * pushRadius;
            
            vec3 colorViolet = vec3(0.1, 0.0, 0.3);
            vec3 colorSilver = vec3(0.8, 0.8, 0.9);
            vec3 colorChaos = mix(colorViolet, colorSilver, aRandom * n1 * 0.5 + 0.5);
            
            float gridSize = 60.0;
            vec3 orderPos = floor(position / gridSize) * gridSize + (gridSize * 0.5);
            float rowIdx = floor(orderPos.y / gridSize);
            float colIdx = floor(orderPos.x / gridSize);
            float zIdx = floor(orderPos.z / gridSize);
            float isFlashingRow = smoothstep(0.9, 1.0, sin(rowIdx * 12.34 + u_time * 5.0 + zIdx));
            float trebleSpike = clamp(u_treble * 2.0, 0.0, 1.0);
            float flash = isFlashingRow * trebleSpike;
            
            vec3 colorColdGrey = vec3(0.1, 0.12, 0.15);
            vec3 colorNeonWhite = vec3(1.0, 1.0, 1.0);
            vec3 colorOrder = mix(colorColdGrey, colorNeonWhite, flash);
            
            vec3 finalPos = mix(chaosPos, orderPos, orderFactor);
            vColor = mix(colorChaos, colorOrder, orderFactor);
            vAlpha = mix(0.3 + bassSpike * 0.4, 0.2 + flash * 0.8, orderFactor);
            
            vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
            float pSize = mix(20.0, 6.0, orderFactor);
            gl_PointSize = pSize * (300.0 / -mvPosition.z) * (1.0 + aRandom);
            gl_Position = projectionMatrix * mvPosition;
            
            #include <fog_vertex>
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        
        #include <fog_pars_fragment>
        
        void main() {
            vec2 cxy = 2.0 * gl_PointCoord - 1.0;
            float r = dot(cxy, cxy);
            if (r > 1.0) discard;
            
            float alpha = exp(-r * 3.0) * vAlpha;
            gl_FragColor = vec4(vColor, alpha);
            
            #include <fog_fragment>
        }
      `
    });

    this.particlesMesh = new THREE.Points(pGeometry, this.particlesMaterial);
    this.scene.add(this.particlesMesh);
  }

  public setTransition(progress: number) {
    this.targetTransition = Math.max(0, Math.min(1, progress));
  }

  private onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.composer.setSize(window.innerWidth, window.innerHeight);
  }

  private tick(time: number) {
    const clockTime = time * 0.001; 

    const freqs = this.audioEngine.getFrequencies();

    this.currentTransition += (this.targetTransition - this.currentTransition) * 0.05;

    // Dive deeply into Z space based on GSAP scroll progress
    const DIVE_START = 200;
    const DIVE_END = -3500;
    const targetZ = DIVE_START + this.currentTransition * (DIVE_END - DIVE_START);
    
    this.camera.position.z = targetZ;
    this.camera.position.x = Math.sin(clockTime * 0.4) * 20;
    this.camera.position.y = Math.cos(clockTime * 0.3) * 15;
    
    this.camera.lookAt(new THREE.Vector3(
        Math.sin(clockTime * 0.2) * 5, 
        Math.cos(clockTime * 0.25) * 5, 
        targetZ - 500
    ));

    // Update Monoliths
    for (const m of this.monoliths) {
      if (m.type === 'A') {
        m.group.rotation.y = clockTime * 0.15;
        m.group.rotation.x = clockTime * 0.08;
      } else if (m.type === 'B') {
        m.group.children.forEach((child, i) => {
          if (i > 2) { 
            child.rotation.x += 0.01;
            child.rotation.y += 0.015;
          }
        });
      } else if (m.type === 'C') {
        m.group.rotation.z = clockTime * -0.05;
      }

      let audioVal = 0;
      if (m.type === 'A') audioVal = freqs.bass;
      if (m.type === 'B') audioVal = freqs.treble;
      if (m.type === 'C') audioVal = freqs.mids;

      m.materials.forEach(mat => {
        if (mat.userData.u_time) mat.userData.u_time.value = clockTime;
        if (mat.userData.u_audio) mat.userData.u_audio.value = audioVal;
      });
    }

    if (this.particlesMaterial && this.particlesMaterial.uniforms) {
        this.particlesMaterial.uniforms.u_time.value = clockTime;
        this.particlesMaterial.uniforms.u_bass.value = freqs.bass;
        this.particlesMaterial.uniforms.u_mids.value = freqs.mids;
        this.particlesMaterial.uniforms.u_treble.value = freqs.treble;
        this.particlesMaterial.uniforms.u_cameraZ.value = targetZ;
    }

    this.composer.render();

    this.reqId = requestAnimationFrame(this.tick.bind(this));
  }

  public dispose() {
    cancelAnimationFrame(this.reqId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
    this.scene.clear();
  }
}
