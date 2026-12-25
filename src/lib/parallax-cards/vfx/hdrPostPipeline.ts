/**
 * @parallax-cards/ui — Alpha-Preserving Selective HDR Bloom + Optical Impact Post-Processing (`HdrPostPipeline`)
 *
 * Uses HalfFloatType MSAA EffectComposer + UnrealBloomPass (threshold >= 1.08 so only hot HDR cores,
 * neon silhouette contours, lightning bolts, glowing tear seams & laser scans bloom cleanly while
 * keeping 2K anime artwork & typography razor-sharp) + unified radial Shockwave/Chroma ImpactPostPass.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const ImpactOpticalShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uAspect: { value: 1.777 },
    uTime: { value: 0.0 },
    uTargetUV: { value: new THREE.Vector2(0.5, 0.5) },
    uShockProgress: { value: 0.0 },
    uShockStrength: { value: 0.0 },
    uChroma: { value: 0.0 },
    uImpactFrame: { value: 0.0 },
    uImpactColor: { value: new THREE.Color('#ffe088') },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uAspect;
    uniform float uTime;
    uniform vec2 uTargetUV;
    uniform float uShockProgress;
    uniform float uShockStrength;
    uniform float uChroma;
    uniform float uImpactFrame;
    uniform vec3 uImpactColor;

    varying vec2 vUv;

    void main() {
      vec2 uv = vUv;
      float activeFx = uShockStrength + uChroma + uImpactFrame;

      // Dormant zero-cost pass-through preserving exact transparent canvas alpha
      if (activeFx <= 0.001) {
        gl_FragColor = texture2D(tDiffuse, uv);
        return;
      }

      vec2 delta = uv - uTargetUV;
      vec2 aspectDelta = vec2(delta.x * uAspect, delta.y);
      float dist = length(aspectDelta);
      vec2 dir = aspectDelta / max(dist, 0.0001);
      vec2 uvDir = vec2(dir.x / max(uAspect, 0.0001), dir.y);

      float ringGlow = 0.0;
      if (uShockStrength > 0.001) {
        float waveR = uShockProgress * 1.15;
        float bandD = (dist - waveR) / 0.072;
        float ring = exp(-(bandD * bandD));
        float falloff = 1.0 - smoothstep(0.55, 1.0, uShockProgress);
        float warp = ring * uShockStrength * falloff * 0.032;
        uv -= uvDir * warp;
        ringGlow = ring * falloff * uShockStrength * 0.45;
      }

      vec2 clampedUv = clamp(uv, vec2(0.001), vec2(0.999));
      vec4 col = texture2D(tDiffuse, clampedUv);

      // Restrained optical chromatic fringe
      float chromaAmt = uChroma * 0.0048 + ringGlow * 0.004;
      if (chromaAmt > 0.0004) {
        vec2 cOff = uvDir * chromaAmt;
        vec4 rS = texture2D(tDiffuse, clamp(clampedUv + cOff, vec2(0.001), vec2(0.999)));
        vec4 bS = texture2D(tDiffuse, clamp(clampedUv - cOff, vec2(0.001), vec2(0.999)));
        col.r = mix(col.r, rS.r, 0.80);
        col.b = mix(col.b, bS.b, 0.80);
        col.a = max(col.a, max(rS.a, bS.a));
      }

      if (ringGlow > 0.001) {
        col.rgb += uImpactColor * ringGlow * 0.48;
        col.a = clamp(col.a + ringGlow * 0.30, 0.0, 1.0);
      }

      // Brief 1-3 frame anime speed-line punch on peak climax
      if (uImpactFrame > 0.002) {
        float ang = atan(aspectDelta.y, aspectDelta.x);
        float rays = 0.5 + 0.5 * sin(ang * 26.0 + uTime * 18.0);
        float raysSharp = rays * rays * rays;
        float edgeMask = smoothstep(0.18, 0.85, dist);
        float punch = uImpactFrame * (0.24 + 0.76 * raysSharp * edgeMask);
        col.rgb += uImpactColor * punch * 0.56;
        col.a = clamp(col.a + punch * 0.28, 0.0, 1.0);
      }

      gl_FragColor = col;
    }
  `,
};

export interface HdrImpactOptions {
  worldPos?: THREE.Vector3 | null;
  color?: string;
  shockStrength?: number;
  chroma?: number;
  bloomBoost?: number;
  impactFrame?: number;
  shockSpeed?: number;
}

export class HdrPostPipeline {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly hdrTarget: THREE.WebGLRenderTarget;
  private readonly composer: EffectComposer;
  private readonly renderPass: RenderPass;
  private readonly bloomPass: UnrealBloomPass;
  private readonly outputPass: OutputPass;
  private readonly impactPass: ShaderPass;

  private baseBloom = 0.24;
  private bloomBoost = 0;
  private shock = { active: false, progress: 0, speed: 1.85, strength: 0 };
  private chroma = 0;
  private impactFrame = 0;
  private readonly projTmp = new THREE.Vector3();

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.camera = camera;

    const size = new THREE.Vector2();
    renderer.getSize(size);
    const w = Math.max(1, size.x);
    const h = Math.max(1, size.y);

    const isWebGL2 = Boolean(renderer.capabilities?.isWebGL2);
    this.hdrTarget = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      samples: isWebGL2 ? 4 : 0,
    });

    this.composer = new EffectComposer(renderer, this.hdrTarget);

    this.renderPass = new RenderPass(scene, camera);
    this.renderPass.clearAlpha = 0;
    this.composer.addPass(this.renderPass);

    // Selective HDR Bloom: threshold >= 1.08 keeps artwork & Gallery White ultra-crisp!
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.22, 1.08);
    // Alpha-preserving bloom composite so CSS backdrop (Obsidian radial or pure #ffffff Gallery) shines seamlessly!
    this.bloomPass.compositeMaterial.fragmentShader = `
      varying vec2 vUv;
      uniform sampler2D blurTexture1;
      uniform sampler2D blurTexture2;
      uniform sampler2D blurTexture3;
      uniform sampler2D blurTexture4;
      uniform sampler2D blurTexture5;
      uniform float bloomStrength;
      uniform float bloomRadius;
      uniform float bloomFactors[NUM_MIPS];
      uniform vec3 bloomTintColors[NUM_MIPS];

      float lerpBloomFactor(const in float factor) {
        float mirrorFactor = 1.2 - factor;
        return mix(factor, mirrorFactor, bloomRadius);
      }

      void main() {
        vec3 b = bloomStrength * (
          lerpBloomFactor(bloomFactors[0]) * bloomTintColors[0] * texture2D(blurTexture1, vUv).rgb +
          lerpBloomFactor(bloomFactors[1]) * bloomTintColors[1] * texture2D(blurTexture2, vUv).rgb +
          lerpBloomFactor(bloomFactors[2]) * bloomTintColors[2] * texture2D(blurTexture3, vUv).rgb +
          lerpBloomFactor(bloomFactors[3]) * bloomTintColors[3] * texture2D(blurTexture4, vUv).rgb +
          lerpBloomFactor(bloomFactors[4]) * bloomTintColors[4] * texture2D(blurTexture5, vUv).rgb
        );
        float a = clamp(max(b.r, max(b.g, b.b)) * 1.15, 0.0, 1.0);
        gl_FragColor = vec4(b, a);
      }
    `;
    this.bloomPass.compositeMaterial.needsUpdate = true;
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.impactPass = new ShaderPass(ImpactOpticalShader);
    this.composer.addPass(this.impactPass);
  }

  public resize(w: number, h: number, dpr = 1): void {
    const cw = Math.max(1, w);
    const ch = Math.max(1, h);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(cw, ch);
    this.bloomPass.resolution.set(cw, ch);
    this.impactPass.uniforms.uAspect.value = cw / ch;
  }

  public setStudioMode(isDark: boolean, boostFactor = 1.0): void {
    this.baseBloom = (isDark ? 0.25 : 0.11) * boostFactor;
    this.bloomPass.threshold = isDark ? 1.06 : 1.16;
  }

  public triggerImpact(opts: HdrImpactOptions = {}): void {
    const {
      worldPos = null,
      color = '#ffe28a',
      shockStrength = 0.72,
      chroma = 0.42,
      bloomBoost = 0.24,
      impactFrame = 0.24,
      shockSpeed = 1.75,
    } = opts;

    if (worldPos) {
      this.projTmp.copy(worldPos).project(this.camera);
      if (this.projTmp.z <= 1.0) {
        this.impactPass.uniforms.uTargetUV.value.set(
          Math.max(0.1, Math.min(0.9, this.projTmp.x * 0.5 + 0.5)),
          Math.max(0.1, Math.min(0.9, this.projTmp.y * 0.5 + 0.5)),
        );
      }
    } else {
      this.impactPass.uniforms.uTargetUV.value.set(0.5, 0.52);
    }

    this.impactPass.uniforms.uImpactColor.value.set(color);
    this.shock.active = shockStrength > 0.01;
    this.shock.progress = 0.0;
    this.shock.strength = shockStrength;
    this.shock.speed = shockSpeed;
    this.chroma = Math.max(this.chroma, chroma);
    this.bloomBoost = Math.max(this.bloomBoost, bloomBoost);
    this.impactFrame = Math.max(this.impactFrame, impactFrame);
  }

  public setTearCharge(progress: number, color = '#ffe28a'): void {
    if (progress > 0.42) {
      const t = (progress - 0.42) / 0.58;
      this.impactPass.uniforms.uImpactColor.value.set(color);
      this.chroma = Math.max(this.chroma, t * t * 0.36);
      this.bloomBoost = Math.max(this.bloomBoost, t * 0.24);
    }
  }

  public reset(): void {
    this.shock.active = false;
    this.shock.progress = 0;
    this.shock.strength = 0;
    this.chroma = 0;
    this.bloomBoost = 0;
    this.impactFrame = 0;
    const u = this.impactPass.uniforms;
    u.uShockProgress.value = 0;
    u.uShockStrength.value = 0;
    u.uChroma.value = 0;
    u.uImpactFrame.value = 0;
    this.bloomPass.strength = this.baseBloom;
  }

  public updateAndRender(dt: number, elapsed: number): void {
    const u = this.impactPass.uniforms;
    u.uTime.value = elapsed;

    if (this.shock.active) {
      this.shock.progress += dt * this.shock.speed;
      if (this.shock.progress >= 1.0) {
        this.shock.active = false;
        this.shock.progress = 0;
        this.shock.strength = 0;
      }
      u.uShockProgress.value = this.shock.progress;
      u.uShockStrength.value = this.shock.strength;
    } else {
      u.uShockStrength.value = 0;
    }

    this.chroma *= Math.exp(-8.5 * dt);
    if (this.chroma < 0.002) this.chroma = 0;
    u.uChroma.value = this.chroma;

    this.impactFrame *= Math.exp(-15.0 * dt);
    if (this.impactFrame < 0.002) this.impactFrame = 0;
    u.uImpactFrame.value = this.impactFrame;

    this.bloomBoost *= Math.exp(-4.2 * dt);
    if (this.bloomBoost < 0.002) this.bloomBoost = 0;
    this.bloomPass.strength = this.baseBloom + this.bloomBoost;

    this.composer.render();
  }

  public dispose(): void {
    this.bloomPass.dispose();
    this.hdrTarget.dispose();
    this.composer.dispose();
  }
}
