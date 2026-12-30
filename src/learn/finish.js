import * as T from 'three'

// Layer long fibres, growth rings, knots and flecks, in bench space.
export function walnut(c, w, h) {
  let seed = 84311
  function rand() {
    seed = Math.imul(16807, seed) >>> 0
    return seed / 4294967296
  }
  const pix = c.createImageData(w, h)
  const grains = Array.from({ length: h * 4 }, () => rand() * 21)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const plank = Math.floor(y / 160),
        seam = y % 160
      const wave = 3 * Math.sin(x * 0.009 + y * 0.013) + 1.2 * Math.sin(x * 0.022 + plank)
      const r = Math.hypot((x - 325 - (plank % 3) * 190) * 0.36, (seam - 78) * 1.46)
      const u = y + wave + 10 * Math.exp(-r * 0.029) * Math.cos(r * 0.13) + 12
      const grain =
        grains[Math.floor(u * 2)] + Math.sin(u * 0.174 + Math.sin(u * 0.43)) * 6 + 3 * Math.sin(u * 0.75)
      const edge = seam === 0 ? -28 : seam === 1 ? 10 : 0
      const v = grain + rand() * 13 + edge + 6 * Math.cos(plank * 2.1) - Math.exp(-r * 0.09) * 34
      const i = (y * w + x) * 4
      pix.data.set([139 + v, 87 + v * 0.94, 57 + v * 0.75, 255], i)
    }
  c.putImageData(pix, 0, 0)
  const g = c.createLinearGradient(0, 0, w, h * 0.2)
  g.addColorStop(0, '#fff4df83')
  g.addColorStop(0.57, '#ffedce0a')
  g.addColorStop(1, '#411c0b32')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  c.save()
  c.transform(1, 0.21, -0.48, 1, 0, 0)
  c.filter = 'blur(17px)'
  for (let i = 0; i < 4; i++) {
    const beam = c.createLinearGradient(0, 0, w * 0.89, 0)
    beam.addColorStop(0, '#fff4dd70')
    beam.addColorStop(1, '#fffdef00')
    c.fillStyle = beam
    c.fillRect(0, 50 + 181 * i, w * 0.89, 147)
  }
  c.restore()
}

// Reflected window bands, mullions, dark base and bright ceiling panels.
export function finish(metal = false) {
  return new T.ShaderMaterial({
    transparent: !metal,
    depthWrite: metal,
    side: metal ? T.FrontSide : T.DoubleSide,
    forceSinglePass: true,
    defines: metal ? { METAL: 1 } : {},
    vertexShader: `
      varying vec3 n;
      varying vec3 eye;
      void main(){
        vec4 p = modelViewMatrix * vec4(position,1.);
        n = normalize(normalMatrix * normal);
        eye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 eye;
      float strip(float v,float width){return 1.-smoothstep(.25*width,width,abs(v));}
      void main(){
        vec3 N=normalize(n), V=normalize(eye);
        vec3 r=reflect(-V,N);
        float f=clamp(1.-abs(dot(N,V)),0.,1.);
        float edge=pow(f,2.4);
        float windowLight=strip(r.x+.83,.195)*strip(r.y-.07,.68)*(1.-.75*strip(fract(r.y*3.)-.5,.046));
        float glare=strip(r.x+.56,.034)+.65*strip(r.x-.74,.055)+.36*strip(r.x-.9,.021);
        float panel=strip(r.y-.8,.08)*strip(fract(r.x*1.75)-.5,.37);
        float highlight=min(1.,windowLight*.88+glare+panel);
        #ifdef METAL
          vec3 color=mix(vec3(.18,.19,.2),vec3(.78,.8,.81),.5+.46*sin(r.x*10.+r.y*6.));
          color+=vec3(.26)*strip(r.x-.35,.19);
          gl_FragColor=vec4(mix(color,vec3(.98,1.,1.),highlight),1.);
        #else
          vec3 tint=mix(vec3(.8,.92,.97),vec3(.1,.21,.25),sqrt(f));
          float opacity=.065+.28*f+edge*.65+highlight*.84;
          gl_FragColor=vec4(mix(tint,vec3(1.),min(1.,highlight+.8*pow(f,7.))),min(.96,opacity)*(gl_FrontFacing?1.:.32));
        #endif
      }`,
  })
}
