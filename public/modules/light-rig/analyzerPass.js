import * as THREE from 'three';

export class AnalyzerPass {
  constructor(renderer) {
    this.renderer = renderer;
    this.buffer = new THREE.WebGLRenderTarget(1, 1, {
      type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
      samples: 2,
    });
    this.material = new THREE.ShaderMaterial({
      uniforms: { image: { value: this.buffer.texture }, mode: { value: 0 }, exposure: { value: 1 } },
      vertexShader: `
        varying vec2 coords;
        void main() {
          coords = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }
      `,
      fragmentShader: `
        uniform sampler2D image;
        uniform int mode;
        uniform float exposure;
        varying vec2 coords;

        vec3 falseColor(float value) {
          if (value < .03) return vec3(.20,.05,.38);
          if (value < .10) return vec3(.14,.21,.83);
          if (value < .20) return vec3(.12,.68,.98);
          if (value < .35) return vec3(.05,.91,.82);
          if (value < .48) return vec3(.21,.84,.40);
          if (value < .55) return vec3(.61,.65,.69);
          if (value < .65) return vec3(.98,.62,.75);
          if (value < .80) return vec3(.98,.92,.17);
          if (value < .95) return vec3(1.,.56,.06);
          return vec3(1.,.13,.08);
        }

        void main() {
          vec3 light = texture2D(image, coords).rgb * exposure;
          // Filmic highlight roll-off, followed by display conversion.
          vec3 c = clamp((light*(2.51*light+.03))/(light*(2.43*light+.59)+.14),0.,1.);
          float y = dot(c,vec3(.2126,.7152,.0722));
          float value = sRGBTransferOETF(vec4(vec3(y),1.)).r;
          vec3 result = sRGBTransferOETF(vec4(c,1.)).rgb;
          if (mode == 1) result = falseColor(value);
          if (mode == 2) result = clamp(1.5 - abs(4.*value - vec3(3.,2.,1.)),0.,1.);
          float noise = fract(52.982*fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))));
          gl_FragColor = vec4(result + (noise-.5)*.012,1.);
        }
      `,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.screen = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  render(scene, camera, mode, exposure) {
    const { renderer, buffer } = this;
    this.material.uniforms.mode.value = ['rgb', 'false-color', 'luminance'].indexOf(mode);
    this.material.uniforms.exposure.value = 2 ** exposure;
    buffer.setSize(renderer.domElement.width, renderer.domElement.height);
    renderer.setRenderTarget(buffer);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.quad, this.screen);
  }
}
