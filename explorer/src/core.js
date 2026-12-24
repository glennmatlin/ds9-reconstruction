import * as THREE from 'three'
import {buildOfficeViewport} from './office-viewport.js'
import {buildOpsCrown} from './ops-crown.js'
import {buildPedestalCastPanels} from './pedestal-cast-panels.js'
import {buildOperationsShoulder} from './operations-shoulder.js'
import {apertureRadius,lookout,seatLookout,sightAngles} from './lookout-band.js'
import {buildArray,crownTurn} from './ops-array.js'
import {buildCoreEscape,coreEscapeBanks} from './core-escape.js'
import { buildReactor } from './reactor-shell.js'
import { facadeProfile, panePitch, sectorCount as windowBayCount, sectorPitch as windowBayPitch } from './window-frames.js'

export {shoulder} from './operations-shoulder.js'

const turn = 2 * Math.PI
const axisAngles = [0, turn / 3, 2 * turn / 3]
const shellSegments = 120
// A 72-sided ring bounds the chord error by 30 mm at R31.5 m.
// Match the saucer lip through the entire Ops stack, including the aperture.
const crownCollarSegments = 72

function at(radius, height, angle) {
  return new THREE.Vector3(radius * Math.cos(angle), height, radius * Math.sin(angle))
}

function add(parent, geometry, material, name) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = name
  parent.add(mesh)
  return mesh
}

function assembly(parent, name) {
  const group = new THREE.Group()
  group.name = name
  parent.add(group)
  return group
}

function shell(parent, material, name, profile, segments = shellSegments) {
  const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height))
  return add(parent, new THREE.LatheGeometry(points, segments), material, name)
}

function band(parent, material, name, radius, bottom, top, segments = shellSegments) {
  return shell(parent, material, name, [
    [radius - 0.7, bottom - 0.8], [radius, bottom], [radius, top],
    [radius - 0.7, top + 0.8],
  ], segments)
}

// Profile endpoints and angular extents are independent so seams can narrow up a bevel.
function panel(parent, material, name, [bottomRadius, bottomY], [topRadius, topY],
  angle, bottomWidth, topWidth = bottomWidth, divisions = 4) {
  const vertices = []
  const indices = []
  for (let i = 0; i <= divisions; i++) {
    const offset = i / divisions - 0.5
    vertices.push(...at(bottomRadius, bottomY, angle + offset * bottomWidth))
    vertices.push(...at(topRadius, topY, angle + offset * topWidth))
    if (i < divisions) {
      const first = i * 2
      indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return add(parent, geometry, material, name)
}

function localMesh(parent, geometry, material, name, radius, height, angle) {
  const mesh = add(parent, geometry, material, name)
  mesh.position.copy(at(radius, height, angle))
  mesh.rotation.y = Math.PI / 2 - angle
  return mesh
}

function box(parent, material, name, radius, height, angle, width, vertical, depth) {
  return localMesh(parent, new THREE.BoxGeometry(width, vertical, depth),
    material, name, radius, height, angle)
}

// The backs are buried in the shell. A beveled lip and a shallow cap
// retain the visible oval without filling the shoulder with full spheres.
function ovalCap(segments) {
  const vertices = [], faces = []
  for (const [r, z] of [[1, -0.35], [0.8, 0.5]]) {
    for (let i = 0; i < segments; i++) {
      const a = i * turn / segments
      vertices.push(r * Math.cos(a), r * Math.sin(a), z)
    }
  }
  vertices.push(0, 0, 1)
  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments
    faces.push(i, j, i + segments, j, j + segments, i + segments,
      i + segments, j + segments, 2 * segments)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

const shoulderOval = ovalCap(12)

function rib(parent, material, name, start, end, lowerRadius, upperRadius, segments = 10) {
  const difference = new THREE.Vector3().subVectors(end, start)
  const geometry = new THREE.CylinderGeometry(upperRadius, lowerRadius, difference.length(), segments)
  const mesh = add(parent, geometry, material, name)
  mesh.position.copy(start).lerp(end, 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), difference.normalize())
  return mesh
}

function fin(parent, material, name, angle, depth, coords) {
  const shape = new THREE.Shape()
  shape.moveTo(...coords[0])
  for (const point of coords.slice(1)) shape.lineTo(...point)
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  geometry.translate(0, 0, -depth / 2)
  const mesh = add(parent, geometry, material, name)
  mesh.rotation.y = -angle
  return mesh
}

// The lower glazed shoulder encloses Stage 17 and the Level 6 galleries.
// Its slope rises over the fitted Level 5 rooms to the five-window bays.
// The bottom of the well and the seat of the Ops assembly stay fixed.
const roofCourse = [
  [119.423,55.45],[118.74,55.81],[116.79,56.26],[107.12,59.19],
  [100,60.16],[81.14,61.10],[77.65,61.31],[75.43,61.45],[73.76,63.26],
  [apertureRadius(lookout.low),lookout.low],[apertureRadius(lookout.high),lookout.high],
  [67.08,72.46],[64.45,72.46],[63.54,72.05],[60.19,71.37],[53.6,71.44],
  [52.1,71.53],[50.45,70.91],[48.26,66.29],[44.82,60.27],[43.04,59.18],
  [32.3,59.18],[31.45,59.72]
]

function roofHeight(r) {
  for (let i=1;i<roofCourse.length;i++) {
    const [outer, high]=roofCourse[i-1], [inner, low]=roofCourse[i]
    if (r>=inner && r<=outer) return THREE.MathUtils.lerp(low,high,(r-inner)/(outer-inner))
  }
  throw Error('Radius outside roof '+r)
}

function galleryJambs(deck,mat) {
  for(const row of sightAngles){
    for(let i=1;i<row.length;i++){
      const a=(row[i]+row[i-1])/2
      const course=[[75.43,61.45],[73.76,63.26],[apertureRadius(lookout.low),lookout.low],
        [apertureRadius(lookout.high),lookout.high]]
      for(let j=1;j<course.length;j++){
        const [r,y]=course[j-1],[s,z]=course[j]
        panel(deck,mat.dark,'Jamb joint',[r+.062,y],[s+.062,z],a,.004,.004,1)
      }
    }
  }
}

function buildUpperDeck(deck,mat,fitCoreCastings) {
  // The fitted jambs narrow the original upper deck framing.
  const jambScale = fitCoreCastings ? .72 : 1
  function plate(name,material,angle,a,b,width,rise=.12,divisions=3) {
    panel(deck,material,name,[a,roofHeight(a)+rise],[b,roofHeight(b)+rise],angle,width,width,divisions)
  }
  galleryJambs(deck,mat)
  for (let s=0;s<30;s++) {
    const angle=s*turn/30
    for(const [a,b] of [[63.45,60.19],[60.19,53.6],[53.6,52.13]]) {
      plate('Inset roof terrace plate',s%5===0?mat.light:mat.hull,angle,a,b,.197)
    }
    for(const [a,b] of [[50.44,48.26],[48.26,44.82],[44.82,43.05]]) {
      plate('Sloped well wall liner',mat.dark,angle,a,b,.198,.12)
    }
    plate('Well floor plate',s%3?mat.dark:mat.hull,angle,42.94,32.65,.193,.065)
    if(s%3===0)box(deck,mat.seam,'Well plate latch',39.3,59.28,angle,1.09,.19,1.56)
  }
  shell(deck,mat.dark,'Circumferential roof seam',[[67.67,71.99],[67.12,72.53],[66.42,72.53]])
  shell(deck,mat.bronze,'Well rim arris',[[53.74,71.48],[52.02,71.67],[50.37,70.91]])
  shell(deck,mat.seam,'Drain at foot of well wall',[[44.08,59.92],[43.03,59.23],[42.59,59.23]])
  for(let j=0;j<windowBayCount;j++) {
    const angle=j*windowBayPitch
    fin(deck,mat.hull,'Roof shoulder radial stiffener',angle,3.86*jambScale,
      [[75.12,60.98],[78.33,61.35],[77.93,63.87],[75.4,64.38],
        [71.81,74.28],[68.34,75.64],[58.72,74.60],[52.49,71.22],
        [64.4,70.44],[68.16,68.83],[70.18,64.06]])
    fin(deck,mat.light,'Stiffener crest',angle,2.98*jambScale,
      [[71.52,74.09],[68.55,75.88],[58.81,74.86],[55.22,72.49],[68.1,74.86]])
  }
}

// The sloping band in miniature views 03 and 04 breaks at the outer
// edge of a shallow soffit. A pair of five-door banks opens through
// the band. Leave their entire sectors free of cladding at the wells.
const lowerShoulder=[
  [90.2,-13],[95.9,-13],[115.15,-.62],[138.6,8.71],[142.42,14.09],[142.42,30],
]

function ventralShoulder(deck,mat){
  const count=18,pitch=turn/count
  const banks=coreEscapeBanks.filter(b=>b.kind==='lower')
  const bevel=(r,drop)=>[r,-13+(r-95.9)*12.38/19.25-drop]
  const slab=(r,drop)=>[r,-.62+(r-115.15)*9.33/23.45-drop]
  for(let i=0;i<count;i++){
    const a=i*pitch,edge=a+pitch/2
    const hatch=banks.some(({theta})=>Math.cos(a+theta*turn/360)>Math.cos(pitch/2))
    const ribAngle=pitch-.029
    fin(deck,mat.hull,'Ventral shoulder rib',edge,2.14,[
      [93.7,-12.55],[95.04,-14.28],[116.51,-2.25],[138.86,7.72],
      [139.74,11.26],[136.52,8.36],[115.04,-.32],[95.9,-12.51],
    ])
    panel(deck,mat.hull,'Ventral outer apron',slab(115.44,.34),slab(138.33,.34),
      a,ribAngle,ribAngle,4)
    for(const r of [118.18,135.37])panel(deck,mat.dark,'Soffit panel joint',
      slab(r-.19,.42),slab(r+.19,.42),a,ribAngle,ribAngle,4)
    for(const side of [-1,1])panel(deck,mat.dark,'Soffit rib reveal',
      bevel(96,.30),bevel(115,.30),edge+side*.013,.004,.004,1)
    // The first and last rows run beyond the pod coamings.
    if(!hatch)panel(deck,mat.hull,'Ventral shoulder facing',
      bevel(96,.27),bevel(115,.27),a,ribAngle,ribAngle,4)
    for(let row=0;row<5;row++){
      const r=98.53+3.52*row
      if(hatch&&row>=2&&row<=3)continue
      const rise=hatch?.16:.36
      if(row<4)panel(deck,mat.dark,'Ventral belt course',
        bevel(r+1.55,rise),bevel(r+1.83,rise),a,ribAngle,ribAngle,4)
      for(let k=-3;k<=3;k++){
        const half=k%3===0?.46:.3
        const w=half*2/r
        panel(deck,mat.seam,'Ventral shoulder port',bevel(r-half,rise+.025),bevel(r+half,rise+.025),
          a+k*.041+(row%2?.006:-.006),w,w,1)
      }
    }
  }
}

function buildPromenade(parent, mat, fitCoreCastings) {
  const promenade = assembly(parent, 'Promenade and upper core')
  // The maximum dimensions anchor the scale. Heights and local bevels remain approximate.
  const pressure = shell(promenade, mat.hull, 'Upper core pressure shell', [
    ...lowerShoulder,
    [138.63,32.7],[125.4,43.82],[124.8,44.12], ...facadeProfile.slice(0,-1),
    ...roofCourse,
  ])
  const joint = band(promenade, mat.seam, 'Shoulder joint', 142.62, 24.4, 26)
  const trim = band(promenade, mat.light, 'Shoulder outer trim', 142.95, 27, 30)
  band(promenade, mat.light, 'Promenade lower sill', 124.8, 42, 44)
  band(promenade, mat.hull, 'Promenade roof lip', 119.74, 55.33, 55.51)
  ventralShoulder(promenade,mat)
  buildUpperDeck(promenade, mat, fitCoreCastings)

  // Keep the occupied Level 6 views in the lower shoulder. A shallow
  // trim follows each bay and leaves the portals and seals clear.
  for (let bay=0;bay<windowBayCount;bay++) {
    const angle=bay*windowBayPitch
    const section=assembly(promenade,'Promenade window bay '+(bay+1))
    for (let row=1;row<facadeProfile.length;row++) {
      const [a,y0]=facadeProfile[row-1], [b,y1]=facadeProfile[row]
      for(let pane=0;pane<4;pane++) {
        const division=angle+(pane-1.5)*panePitch
        panel(section,mat.dark,'Promenade vertical panel seam',
          [a+.021,y0],[b+.021,y1],division,.0012,.0012,1)
      }
    }
    panel(section,mat.hull,'Promenade buttress',
      [125.17,43.9],[119.73,55.65],angle-windowBayPitch/2,.030,.023,1)
  }
  seatLookout(promenade,pressure,mat)

  return [pressure, joint, trim]
}

const skirtCourse = [
  roofCourse.at(-1), [30.68, 63.64], [29.46, 68.23], [27.80, 73.02],
  [26.18, 76.80], [25.28, 79.72],
]

// Coordinates are the pre-refit profile heights and the corresponding radial
// reduction and rise measured on the film pedestal. Keep the collar untouched.
const pedestalFootProfile = [
  [59.55, 4.45, 2.28], [63.64, 3.70, 1.70], [68.23, 2.60, 1.00],
  [73.02, 1.35, 0.40], [76.80, 0.45, 0.05], [79.50, 0.0, 0.0],
]

const wellFloorReturn = [
  [26.65, 62.10], [27.22, 62.06], [29.35, 60.96], [31.45, 59.72],
  [32.85, 59.36], [32.85, 58.92], [31.45, 59.20], [29.35, 60.44],
  [27.22, 61.54], [26.65, 61.58],
]

function pedestalFoot(radius, height) {
  if (radius < 24.80 || radius > 32.50 || height < pedestalFootProfile[0][0] ||
      height >= pedestalFootProfile.at(-1)[0]) return [radius,height]
  for (let i = 1; i < pedestalFootProfile.length; i++) {
    const [lo,r0,z0] = pedestalFootProfile[i-1], [hi,r1,z1] = pedestalFootProfile[i]
    if (height >= lo && height <= hi) {
      const fraction = (height-lo)/(hi-lo)
      return [radius-THREE.MathUtils.lerp(r0,r1,fraction),height+THREE.MathUtils.lerp(z0,z1,fraction)]
    }
  }
  return [radius,height]
}

function fitPedestalDetail(mesh) {
  // Evaluate the original vertices in the same assembled local metric frame
  // used by the Blender refinement, then return to the part's native space.
  mesh.updateMatrix()
  const inverse=mesh.matrix.clone().invert(), point=new THREE.Vector3()
  const position=mesh.geometry.attributes.position
  let changed=false
  for (let i=0;i<position.count;i++) {
    point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix)
    const radius=Math.hypot(point.x,point.z)
    const [fitRadius,fitHeight]=pedestalFoot(radius,point.y)
    if (fitRadius===radius&&fitHeight===point.y) continue
    const scale=fitRadius/radius
    point.x*=scale
    point.y=fitHeight
    point.z*=scale
    point.applyMatrix4(inverse)
    position.setXYZ(i,point.x,point.y,point.z)
    changed=true
  }
  if (changed) {
    position.needsUpdate=true
    mesh.geometry.computeVertexNormals()
    mesh.geometry.computeBoundingBox()
    mesh.geometry.computeBoundingSphere()
  }
}

function buildPedestal(ops, mat, floorSegments, castPedestalStudy) {
  shell(ops, mat.hull, 'Ops pedestal and neck', [
    ...skirtCourse.map(([radius,height])=>pedestalFoot(radius,height)), [24.29, 80.33], [23.56, 80.49], [11.42, 80.49],
    [10.92, 81.06], [10.92, 84.5], [10.38, 85.05], [10.38, 86.95],
    [12.17, 87.48], [15.34, 88.49], [15.34, 92.82], [16, 94],
  ], crownCollarSegments)
  shell(ops, mat.dark, 'Recessed pedestal collar',
    [[25.36, 79.59], [24.31, 80.56], [23.50, 80.68], [11.45, 80.68], [10.88, 81.34]], crownCollarSegments)
  shell(ops, mat.bronze, 'Neck lower flange',
    [[10.92, 83.12], [11.43, 83.38], [11.43, 84.48], [10.47, 85.09]], crownCollarSegments)
  shell(ops, mat.light, 'Neck upper flange',
    [[10.38, 86.15], [11.51, 86.43], [11.51, 87.21], [12.18, 87.52]], crownCollarSegments)

  const detailStart=ops.children.length
  for (let i = 0; i < 10; i++) {
    const a = i * turn / 10
    for (let p = 1; p < skirtCourse.length; p++) {
      const [r0, y0] = skirtCourse[p - 1], [r1, y1] = skirtCourse[p]
      panel(ops, i % 3 ? mat.hull : mat.light, 'Pedestal apron plate',
        [r0 + 0.19, y0], [r1 + 0.19, y1], a, 0.584, 0.564, 5)
      panel(ops, mat.bronze, 'Apron panel edge',
        [r0 + 0.25, y0], [r1 + 0.25, y1], a + 0.29, 0.026, 0.037, 2)
    }
    fin(ops, mat.hull, 'Pedestal canted rib', a + Math.PI / 10, 0.97,
      [[31.28, 59.62], [32.13, 59.84], [30.97, 64.15], [29.83, 68.61],
        [26.69, 77.30], [25.52, 79.85], [25.07, 79.56], [27.12, 74.20]])
    box(ops, mat.bronze, 'Apron inspection cap', 30.46, 66.16, a, 0.86, 0.62, 0.28).rotateX(0.23)
  }
  for (const mesh of ops.children.slice(detailStart)) fitPedestalDetail(mesh)
  if (castPedestalStudy) buildPedestalCastPanels(ops, mat, skirtCourse.map(([r,y])=>pedestalFoot(r,y)))
  const floorCourse=[...wellFloorReturn].reverse()
  shell(ops, mat.dark, 'Ops pedestal well floor return', [...floorCourse,floorCourse[0]], floorSegments)
}

// In the wide and side views the way the three receivers overlap
// places them between the primary links. The close-up fixes the
// almost level arms and the span of each broad receiver.
export const serviceBearings=axisAngles.map(a=>a+crownTurn)
const fingers = [
  [12.1,14.5,87.73,93.02],[19.4,13.95,87.36,93.31],[27.5,10.67,87.79,92.56],
  [40.8,8.12,87.92,92.42],[54.6,6.45,88.01,92.04],
  [62.6,5.71,88.13,91.41],[66.4,4.92,88.41,91.17],
]

function loftFinger(ops, mat, angle) {
  const vertices = [], faces = []
  for (const [r, width, low, high] of fingers) {
    const x = width / 2, c = 0.37
    for (const [u, h] of [
      [-x, low + c], [-x + c, low], [x - c, low], [x, low + c],
      [x, high - c], [x - c, high], [-x + c, high], [-x, high - c],
    ]) vertices.push(u, h, r)
  }
  for (let i = 1; i < fingers.length; i++) for (let j = 0; j < 8; j++) {
    const a = (i - 1) * 8 + j, b = (i - 1) * 8 + (j + 1) % 8
    faces.push(a, b, a + 8, b, b + 8, a + 8)
  }
  const end = vertices.length / 3 - 8
  for (let i = 1; i < 7; i++) faces.push(0, i + 1, i, end, end + i, end + i + 1)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(faces)
  localMesh(ops, geometry.toNonIndexed(), mat.hull, 'Raised radial finger beneath Ops', 0, 0, angle)
    .geometry.computeVertexNormals()

  for (let i = 1; i < fingers.length; i++) {
    const [r0, width0, low0, high0] = fingers[i - 1], [r1, width1, low1, high1] = fingers[i]
    const r = (r0 + r1) / 2, y = (high0 + high1) / 2 + 0.08
    const top = box(ops, mat.bronze, 'Finger service panel', r, y, angle, (width0 + width1) * 0.34, 0.24, r1 - r0 - 0.78)
    top.rotateX(Math.atan2(high0 - high1, r1 - r0))
    for (const sign of [-1, 1]) {
      const rail = box(ops, mat.bronze, 'Finger inset side rail',
        r, (low0 + high0 + low1 + high1) / 4, angle, 0.26, 0.72, r1 - r0 - 0.42)
      rail.translateX(sign * (width0 + width1) / 4)
      rail.rotateY(Math.atan2(sign * (width1 - width0) / 2, r1 - r0))
      rail.rotateX(Math.atan2((high0 + low0 - high1 - low1) / 2, r1 - r0))
    }
  }
}

function receiverShape(parent, mat, name, points, facing, depth) {
  const profile = new THREE.Shape(points.map(([x,y]) => new THREE.Vector2(x,y)))
  const part = add(parent, new THREE.ExtrudeGeometry(profile, {depth,bevelEnabled:false}), mat, name)
  part.position.z = facing
}

// Each receiver is an external attachment. In the close view the
// outboard cheeks pitch forward at their lower edge, with an inset
// vent on either side of the oval. Keep the outer corners at full
// height, above the underside of the smaller command saucer.
function buildFingerReceiver(ops, mat, angle) {
  const receiver = assembly(ops,'Service receiver')
  receiver.position.copy(at(66.95,90.21,angle))
  receiver.rotation.set(-.39,Math.PI/2-angle-.09,.04,'YXZ')
  receiverShape(receiver, mat.hull, 'Outer service receiver', [
    [-20.58,-3.97],[-20.58,3.97],[-9.48,6.68],[-6.32,4.83],[6.32,4.83],
    [9.48,6.68],[20.58,3.97],[20.58,-3.97],[9.48,-6.68],[6.32,-4.83],
    [-6.32,-4.83],[-9.48,-6.68],
  ], -1.92, 2.80)
  for (const s of [-1,1]) {
    for (const t of [-1,1]) {
      const points=[[10.01,.22],[10.8,5.60],[19.82,3.44],[19.82,.22]]
      const cheek=points.map(([x,y])=>[s*x,t*y])
      receiverShape(receiver,mat.bronze,'Recessed receiver cheek',cheek,.88,.13)
      for (let i=0;i<8;i++) {
        const x=11.18+i*1.13,h=5.09-.237*(x-10.8)
        const strip=add(receiver,new THREE.BoxGeometry(.18,h,.18),mat.hull,'Receiver cooling rib')
        strip.position.set(s*x,t*(.26+h/2),1.04)
        strip.rotation.z=-s*t*.165
      }
    }
    const edge=add(receiver,new THREE.BoxGeometry(.27,9.8,.27),mat.dark,'Receiver joint')
    edge.position.set(6.32*s,0,.88)
  }
  const lens=add(receiver,shoulderOval,mat.hull,'Service receiver central oval')
  lens.position.z=1.04
  lens.scale.set(5.01,3.58,.51)
  for(const y of [-1.63,0,1.63]){
    const slat=add(receiver,new THREE.BoxGeometry(y?7.21:8.66,.135,.27),mat.bronze,'Receiver central slat')
    slat.position.set(0,y,1.48)
  }
}

function buildOps(parent, mat, floorSegments, castPedestalStudy) {
  const ops = assembly(parent, 'Ops and communications crown')
  buildPedestal(ops, mat, floorSegments, castPedestalStudy)

  shell(ops, mat.bronze, 'Ops lower saucer', [
    [16, 94], [17, 96.3], [23, 97], [27.5, 99.8], [29.45, 102.6],
    [29.45, 104], [28.3, 106.1], [26, 108],
  ], crownCollarSegments)
  const seat = shell(ops, mat.hull, 'Ops roof and seat', [
    [26.1, 107.4], [22.25, 109], [19.7, 112.2], [20.2, 113.4],
    [19.1, 116.6], [15.6, 120.8], [12.0, 120.89], [10.3, 121.10],
    [5.81, 123.55], [3.1, 123.55], [2.66, 122.21], [0, 122.21],
  ], crownCollarSegments)
  buildOfficeViewport(ops,mat,seat)
  band(ops, mat.light, 'Ops saucer lip', 29.715, 102.9, 103.6, crownCollarSegments)
  buildOpsCrown(ops, mat, { panel, shell })
  for (const angle of serviceBearings) {
    loftFinger(ops, mat, angle)
    buildFingerReceiver(ops, mat, angle)
  }

  buildArray(ops, mat)
}

export function buildCore(mat, { includeShoulder = true, preview = false, fitCoreCastings = true, castPedestalStudy = false } = {}) {
  const core = new THREE.Group()
  core.name = 'Deep Space Nine central core'
  const skins = buildPromenade(core, mat, fitCoreCastings)
  buildCoreEscape(core, mat, skins)
  // The preview uses alternate angular rings of the same closed annulus.
  buildOps(core, mat, preview ? crownCollarSegments / 2 : crownCollarSegments, castPedestalStudy && !preview)
  if (includeShoulder) buildOperationsShoulder(core, mat)
  buildReactor(core, mat, { assembly, shell, band, at, rib, box, panel }, preview, fitCoreCastings && !preview)
  return core
}
