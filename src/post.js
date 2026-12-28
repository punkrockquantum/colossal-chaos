// Colossal Chaos: post-processing. Scene (HDR, with depth) -> volumetric light (ray-marched sun
// shafts through the water and the squid's own light-organ beam) -> emissive bloom -> ACES tone
// mapping -> colour grading (lift/gamma/gain, saturation, temperature, split-tone, vignette,
// lens wobble and chromatic fringing, film grain, damage and ink overlays).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { causticTex } from './textures.js';

const quadVS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }';

class VolumetricPass extends Pass {
  constructor(camera) {
    super();
    this.camera = camera;
    this.uniforms = {
      tDiffuse: { value: null }, tDepth: { value: null }, tShaft: { value: causticTex() },
      uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() },
      uSurf: { value: 0 }, uSun: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
      uSigma: { value: 0.05 }, uMaxD: { value: 40 }, uTime: { value: 0 }, uSteps: { value: 24 },
      uLamp: { value: 0 }, uLampDir: { value: new THREE.Vector3(0, 0, -1) }, uLampCol: { value: new THREE.Color() }, uLampCos: { value: 0.85 }, uLampRange: { value: 10 },
    };
    this.fsQuad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: quadVS,
      fragmentShader: `
        uniform sampler2D tDiffuse, tDepth, tShaft; uniform mat4 uInvProj, uCamWorld; uniform vec3 uCamPos, uSunDir, uSunCol, uLampDir, uLampCol;
        uniform float uSurf, uSun, uSigma, uMaxD, uTime, uSteps, uLamp, uLampCos, uLampRange; varying vec2 vUv;
        float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        float hg(float c, float g){ float g2 = g*g; return (1.0-g2) / (4.0*3.14159*pow(1.0+g2-2.0*g*c, 1.5)); }
        void main(){
          vec4 base = texture2D(tDiffuse, vUv);
          float d = texture2D(tDepth, vUv).x;
          vec4 ndc = vec4(vUv*2.0-1.0, d*2.0-1.0, 1.0);
          vec4 vp = uInvProj * ndc; vp /= vp.w;
          vec3 wp = (uCamWorld * vec4(vp.xyz, 1.0)).xyz;
          vec3 rd = wp - uCamPos; float len = length(rd); rd /= len;
          len = min(len, uMaxD);
          float steps = uSteps, dl = len / steps, j = ign(gl_FragCoord.xy + fract(uTime*7.0)*64.0);
          vec3 acc = vec3(0.0); float T = 1.0;
          float phSun = hg(dot(rd, uSunDir), 0.55);
          for (int i = 0; i < 48; i++) {
            if (float(i) >= steps) break;
            float t = (float(i) + j) * dl; vec3 p = uCamPos + rd*t;
            T = exp(-uSigma * t);
            if (uSun > 0.0) {
              float below = max(uSurf - p.y, 0.0);
              vec2 q = p.xz + uSunDir.xz / max(uSunDir.y, 0.2) * below;
              float a = texture2D(tShaft, q*0.035 + vec2(uTime*0.006, uTime*0.004)).r;
              float b = texture2D(tShaft, q*0.021 - vec2(uTime*0.004, -uTime*0.005)).r;
              float shaft = 0.25 + 1.6*pow(a*0.6 + b*0.6, 2.0);
              acc += uSunCol * shaft * exp(-below*0.035) * phSun * T * dl * uSun * 0.45;
            }
            if (uLamp > 0.0) {
              vec3 lv = p - uCamPos; float ld = length(lv);
              float cone = smoothstep(uLampCos, mix(uLampCos, 1.0, 0.5), dot(lv/ld, uLampDir));
              acc += uLampCol * cone * uLamp / (1.0 + ld*ld/(uLampRange*uLampRange)*8.0) * T * dl * 0.018;
            }
          }
          gl_FragColor = vec4(base.rgb + acc * uSigma * 6.0, base.a);
        }`,
    }));
  }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.uniforms, c = this.camera;
    u.tDiffuse.value = readBuffer.texture; u.tDepth.value = readBuffer.depthTexture;
    u.uInvProj.value.copy(c.projectionMatrixInverse); u.uCamWorld.value.copy(c.matrixWorld); u.uCamPos.value.setFromMatrixPosition(c.matrixWorld);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.fsQuad.render(renderer);
  }
  dispose() { this.fsQuad.dispose(); }
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uLift: { value: new THREE.Vector3() }, uGamma: { value: new THREE.Vector3(1, 1, 1) }, uGain: { value: new THREE.Vector3(1, 1, 1) },
    uSat: { value: 1 }, uTemp: { value: 0 }, uVig: { value: 1 }, uTime: { value: 0 }, uHurt: { value: 0 }, uInk: { value: 0 }, uAber: { value: 0.012 },
    uGrain: { value: 0.035 }, uWarp: { value: 1 }, uFade: { value: 0 }, uFlash: { value: 0 }, uDry: { value: 0 }, uAspect: { value: 1 },
  },
  vertexShader: quadVS,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec3 uLift, uGamma, uGain; uniform float uSat, uTemp, uVig, uTime, uHurt, uInk, uAber, uGrain, uWarp, uFade, uFlash, uDry, uAspect; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 uv = vUv;
      uv += uWarp * vec2(sin(uv.y*21.0 + uTime*1.3), cos(uv.x*17.0 + uTime*1.1)) * 0.0016;
      vec2 dc = uv - 0.5; float r2 = dot(dc, dc);
      vec3 c = vec3(texture2D(tDiffuse, uv + dc*uAber*r2*4.0).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dc*uAber*r2*4.0).b);
      // ASC CDL style grade in display space
      c = clamp(c * uGain + uLift * (1.0 - c), 0.0, 1.0);
      c = pow(c, 1.0 / uGamma);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c += uTemp * vec3(0.05, 0.005, -0.05);
      c = mix(c * vec3(0.94, 1.0, 1.05), c * vec3(1.04, 1.0, 0.95), smoothstep(0.2, 0.8, l));
      // soft S-curve
      c = mix(c, c*c*(3.0-2.0*c), 0.25);
      vec2 vc = dc * vec2(uAspect, 1.0);
      float vig = smoothstep(1.05, 0.25, length(vc) * uVig);
      c *= mix(0.55, 1.0, vig);
      // damage: red pulse from the edges; drying out: pale cracked haze
      float edge = smoothstep(0.25, 0.9, length(vc));
      c = mix(c, vec3(0.45, 0.02, 0.02), uHurt * edge * 0.85);
      c = mix(c, vec3(0.85, 0.8, 0.7), uDry * edge * 0.6);
      // ink cloud: dark sepia that swallows the view
      c = mix(c, vec3(0.03, 0.02, 0.015), uInk * (0.55 + 0.45*edge));
      c += uFlash;
      c += (h(uv * vec2(1931.0, 1777.0) + fract(uTime)) - 0.5) * uGrain;
      c = mix(c, vec3(0.0), uFade);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export class Post {
  constructor(renderer, scene, camera) {
    this.r = renderer;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType });
    rt.depthTexture = new THREE.DepthTexture(size.x, size.y); rt.depthTexture.type = THREE.UnsignedIntType;
    this.composer = new EffectComposer(renderer, rt);
    this.render_ = new RenderPass(scene, camera);
    this.vol = new VolumetricPass(camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.85, 0.55, 0.85);
    this.output = new OutputPass();
    this.grade = new ShaderPass(GradeShader);
    for (const p of [this.render_, this.vol, this.bloom, this.output, this.grade]) this.composer.addPass(p);
    this.g = this.grade.uniforms;
  }
  setScene(scene, camera) { this.render_.scene = scene; this.render_.camera = camera; this.vol.camera = camera; }
  setSize(w, h, pr) { this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.g.uAspect.value = w / h; }
  setGrade([lift, gamma, gain, sat, temp]) { this.g.uLift.value.set(...lift); this.g.uGamma.value.set(...gamma); this.g.uGain.value.set(...gain); this.g.uSat.value = sat; this.g.uTemp.value = temp; }
  render(dt, t) { this.g.uTime.value = t; this.vol.uniforms.uTime.value = t; this.composer.render(dt); }
}
