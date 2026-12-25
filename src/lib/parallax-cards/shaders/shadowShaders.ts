/**
 * @parallax-cards/ui — Analytic Floor Shadow Shader (`b0`) & Commercial HDR Studio Softbox Environment (`a0`)
 *
 * Uses tall narrow HDR emissive vertical strip-lights (warm top softbox + left cyan strip + right warm-gold strip
 * + back violet rim) to paint liquid metallic specular ribbons across puffed aluminum foil pouches, crinkle normals,
 * and frosted beveled acrylic slabs.
 */

import * as THREE from 'three';

/**
 * Dual-Gaussian analytic contact + ambient floor shadow (`b0`).
 * Zero texture aliasing, silky feathered falloff matching museum gallery lighting.
 */
export function createFloorShadowMaterial(initialOpacity = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uOpacity: { value: initialOpacity },
      uSqueeze: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uSqueeze;
      varying vec2 vUv;
      void main() {
        vec2 q = vUv - 0.5;
        q.x /= max(0.32, uSqueeze);
        float ambient = exp(-dot(q * q, vec2(11.5, 24.0))) * 0.22;
        float contact = exp(-dot(q * q, vec2(26.0, 92.0))) * 0.52;
        float alpha = clamp((ambient + contact) * uOpacity, 0.0, 0.72);
        gl_FragColor = vec4(0.035, 0.068, 0.102, alpha);
      }
    `,
  });
}

/**
 * Commercial Studio Softbox HDR PMREM Environment (`a0`):
 * Tall narrow vertical cyan & 24K warm-gold studio tubes + overhead warm softbox + rear rim strip.
 * Creates unmistakable luxury anisotropic specular ribbons gliding across curved aluminum foil pillows!
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#131b34');

  const makePanel = (colorHex: string, intensity: number) =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });

  // Overhead warm museum softbox
  const topBox = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), makePanel('#fff9ea', 1.95));
  topBox.position.set(0, 7.2, 2.6);
  topBox.lookAt(0, 0, 0);
  envScene.add(topBox);

  // Tall thin left cool-cyan specular tube (carves crisp vertical highlight along left pillow shoulder)
  const leftStrip = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 14), makePanel('#6ec8ff', 2.2));
  leftStrip.position.set(-5.6, 0.4, 3.8);
  leftStrip.lookAt(0, 0, 0);
  envScene.add(leftStrip);

  // Tall thin right warm-24K-gold specular tube (carves warm gold liquid reflection along right shoulder)
  const rightStrip = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 13), makePanel('#ffe094', 2.15));
  rightStrip.position.set(5.6, 0.4, 3.6);
  rightStrip.lookAt(0, 0, 0);
  envScene.add(rightStrip);

  // Rear violet-rose accent rim tube for back fin seal & acrylic edge refraction
  const backStrip = new THREE.Mesh(new THREE.PlaneGeometry(8, 12), makePanel('#a478ff', 1.48));
  backStrip.position.set(0, 1.2, -5.5);
  backStrip.lookAt(0, 0, 0);
  envScene.add(backStrip);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });

  return rt.texture;
}

/**
 * Adds a 4-point commercial cinema product light rig (Hemisphere + Warm Key + Cyan Fill + Gold Lower Rim)
 * to carve dramatic depth on sculpted metallic foil pouches, crinkles, and acrylic slabs.
 */
export function attachStudioLights(scene: THREE.Scene): void {
  const hemi = new THREE.HemisphereLight('#f2f6ff', '#262244', 0.78);
  const key = new THREE.DirectionalLight('#fff6e2', 1.44);
  key.position.set(3.4, 5.4, 5.2);
  const fill = new THREE.DirectionalLight('#70c6ff', 0.86);
  fill.position.set(-4.6, 1.6, 3.8);
  const rim = new THREE.DirectionalLight('#ffd478', 0.56);
  rim.position.set(0.4, -4.4, 3.6);
  scene.add(hemi, key, fill, rim);
}
