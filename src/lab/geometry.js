import {
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  Vector2,
} from 'three'
import { surfaces } from './surfaces'

// Each pair of geometry and material is drawn as a single instanced batch.
// Local coordinate frames let walls and furniture share primitives across the room.
export function builder(onReady) {
  const maps = surfaces(onReady)
  const profile = (points) =>
    new LatheGeometry(
      points.map((p) => new Vector2(...p)),
      10,
    )
  const shapes = {
    box: new BoxGeometry(),
    plane: new PlaneGeometry(),
    disk: new CircleGeometry(0.5, 32),
    cylinder: new CylinderGeometry(0.5, 0.5, 1, 9),
    band: new CylinderGeometry(0.5, 0.5, 1, 10, 1, true),
    pot: new CylinderGeometry(0.5, 0.37, 1, 18),
    sphere: new SphereGeometry(0.5, 7, 5),
    flask: profile([
      [0, 0],
      [0.44, 0],
      [0.5, 0.05],
      [0.49, 0.14],
      [0.16, 0.69],
      [0.16, 0.97],
      [0.2, 0.98],
      [0.2, 1],
    ]),
    bottle: profile([
      [0.5, 0],
      [0.5, 0.76],
      [0.26, 0.88],
      [0.26, 1],
    ]),
  }
  const materials = {
    matte: new MeshLambertMaterial(),
    plain: new MeshBasicMaterial(),
    metal: new MeshPhongMaterial({ shininess: 38, specular: 0xbbced7 }),
    shiny: new MeshPhongMaterial({ shininess: 25, specular: 0x797776 }),
    glass: new MeshPhongMaterial({
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
      shininess: 36,
      specular: 0xffffff,
    }),
    frosted: new MeshBasicMaterial({ transparent: true, opacity: 0.64, depthWrite: false }),
  }
  for (const [name, map] of Object.entries(maps)) {
    materials[name] = ['oak', 'wall', 'ceiling', 'cupboard'].includes(name)
      ? new MeshLambertMaterial({ map })
      : new MeshBasicMaterial({
          map,
          transparent: name === 'shade' || name === 'shadow',
          depthWrite: !['shade', 'shadow'].includes(name),
        })
  }
  // Diffuse light from the west windows across the work islands. Use
  // world position so the light stays on the surfaces as the student moves.
  for (const name of ['wall', 'cupboard', 'oak', 'matte', 'ceiling']) {
    materials[name].onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 roomPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nroomPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;',
        )
      shader.fragmentShader =
        'varying vec3 roomPoint;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      float daylight=1.-smoothstep(-6.,6.,roomPoint.x);
      float stripe=abs(fract((roomPoint.z-.21*roomPoint.x)*.94)-.5);
      float beam=smoothstep(.09,.27,stripe)*daylight;
      float inside=1.-smoothstep(-2.8,-1.6,roomPoint.z);
      vec3 lightFactor=vec3(.71,.755,.805)+daylight*.19+vec3(.245,.227,.191)*beam;
      diffuseColor.rgb*=mix(vec3(1.),lightFactor,inside);`,
        )
    }
  }
  materials.glass.side = DoubleSide
  materials.glass.forceSinglePass = true
  const groups = new Map()
  const local = new Object3D()
  let base = new Matrix4(),
    target
  function batch(parent, draw) {
    target = parent
    groups.set(parent, new Map())
    draw()
  }
  function frame(x, y, z, angle, draw) {
    const previous = base
    base = base.clone().multiply(new Matrix4().makeRotationY(angle).setPosition(x, y, z))
    draw()
    base = previous
  }
  function add(shape, x, y, z, w, h, d, color, mat = 'matte', rx = 0, ry = 0, rz = 0) {
    const key = shape + ':' + mat
    const parts = groups.get(target)
    if (!parts.has(key)) parts.set(key, { shape, mat, items: [] })
    local.position.set(x, y, z)
    local.scale.set(w, h, d)
    local.rotation.set(rx, ry, rz, 'YXZ')
    local.updateMatrix()
    parts.get(key).items.push([new Matrix4().multiplyMatrices(base, local.matrix), color])
  }
  const box = (...args) => add('box', ...args)
  const panel = (x, y, z, w, h, mat, ry = 0, rx = 0, tint = 0xffffff) =>
    add('plane', x, y, z, w, h, 1, tint, mat, rx, ry)
  const cylinder = (x, y, z, r, h, color, mat, rx, rz) =>
    add('cylinder', x, y, z, 2 * r, h, 2 * r, color, mat, rx, 0, rz)
  const shade = (x, y, z, w, d) => panel(x, y, z, w, d, 'shade', 0, -Math.PI / 2)
  function finish() {
    const meshes = []
    for (const [parent, batches] of groups) {
      for (const { shape, mat, items } of batches.values()) {
        const mesh = new InstancedMesh(shapes[shape], materials[mat], items.length)
        const tint = new Color()
        items.forEach(([matrix, color], i) => {
          mesh.setMatrixAt(i, matrix)
          mesh.setColorAt(i, tint.set(color))
        })
        parent.add(mesh)
        meshes.push(mesh)
      }
    }
    groups.clear()
    return () => {
      for (const obj of [
        ...meshes,
        ...Object.values(maps),
        ...Object.values(materials),
        ...Object.values(shapes),
      ])
        obj.dispose()
    }
  }
  return { batch, frame, add, box, panel, cylinder, shade, finish }
}
