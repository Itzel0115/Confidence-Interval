// 2304 室 2.5D 場景：原畫投影在代理幾何上，人物站在自己的深度上，交給深度緩衝決定誰擋誰。
// 這個檔連同 three.js 只在進辦公室時由 OfficeLayer 動態載入。鏡頭固定在原畫的正交相機。
import * as THREE from 'three'
import { BASE_PULL, atlasRow, headingOf, pullAt, sectorOf, standAt } from './coords'
import type { Stand } from './coords'
import { ghostFragment, paintFragment, paintVertex, spriteFragment, spriteVertex } from './shaders'
import { C, CHAR_SCREEN_H, Dof, GEOMETRY, IMG_H, IMG_W, LAMPS, S, Yof } from './spec'
import type { Piece } from './spec'

THREE.ColorManagement.enabled = false // 顏色都當成螢幕數值直接用

/** 畫在情報板上的小東西（圖釘、卡片）；位置與大小用原畫 px */
export interface Decal {
  x: number
  y: number
  w: number
  h: number
  rot?: number
  color: string
  opacity: number
  round?: boolean
}
/** 每一格的輸入：位置由遊戲算好 */
export interface Pose {
  /** 腳底，原畫 px */
  sx: number
  sy: number
  walking: boolean
  /** 走路格數（和平面版同一個計數，腳步聲跟得上） */
  frame: number
  /** 停下來時面向哪裡（最近的熱點，原畫 px）；沒有就維持走過來的方向 */
  look?: [number, number] | null
}
export interface SceneOptions {
  urls: Record<'room' | 'city' | 'ada' | 'adaN' | 'milo' | 'miloN', string>
  /** 米洛腳底，原畫 px */
  milo: { sx: number; sy: number }
  facing: 1 | -1
  /** 軟體繪圖的機器直接放棄，走平面 */
  rejectSlow: boolean
}
export interface OfficeScene {
  resize: (w: number, h: number, dpr: number) => void
  /** 推進 dt 秒並畫一格 */
  render: (dt: number, pose: Pose) => void
  setMood: (m: { dim: boolean; calm: boolean; decals: Decal[] }) => void
  /** 等著色器編好，第一格才不會卡住 */
  ready: () => Promise<void>
  dispose: () => void
  /** 除錯與檢查用（?qa=1）：現在站的位置、投影回畫面的腳底、朝向 */
  probe: () => { stand: Stand; foot: [number, number]; pull: number; sector: number; row: number; frame: number; gl: string }
  /** 除錯用：still＝拿掉人物、燈閃與雨，只剩投影的原畫；flash＝打一次閃電；pose＝把艾達擺到指定位置（null 取消） */
  debug: (o: { still?: boolean; flash?: boolean; pose?: (Pose & { sector?: number }) | null }) => void
}

const NL = LAMPS.length
const NC = 2
/** 艾達圖集：5 列（南、東南、東、東北、北）× 4 欄（右腳在前、併攏、左腳在前、併攏） */
const ATLAS = { cols: 4, rows: 5, cellW: 288, cellH: 400, figH: 340, footY: 380 }
const MILO = { w: 167, h: 525, figH: 520, footPad: 7, tall: 1.04 }
const BOARD_D = Dof(697) - 1 // 情報板正面再往前一點

const world = (x: number, Y: number, D: number) => new THREE.Vector3(x, Y, -D)
const UP = new THREE.Vector3(0, C, -S)
const DIR = new THREE.Vector3(0, -S, -C)
const screenToWorld = (sx: number, sy: number, t = 0) => new THREE.Vector3(sx, 0, 0).addScaledVector(UP, IMG_H - sy).addScaledVector(DIR, t)

function boxGeo(x: [number, number], Y: [number, number], D: [number, number]) {
  const g = new THREE.BoxGeometry(x[1] - x[0], Y[1] - Y[0], D[1] - D[0])
  g.translate((x[0] + x[1]) / 2, (Y[0] + Y[1]) / 2, -(D[0] + D[1]) / 2)
  return g
}
function pieceGeo(g: Piece): THREE.BufferGeometry {
  const lvl = g.lvl ?? 0
  if (g.t === 'wbox') return boxGeo(g.x, g.Y, g.D)
  if (g.t === 'box') {
    const Df = Dof(g.base, lvl)
    return boxGeo(g.x, [lvl + (g.lift ?? 0) / C, lvl + g.h / C], [Df, Df + Math.max(g.d / S, 3)])
  }
  if (g.t === 'prism') {
    const shape = new THREE.Shape(g.pts.map(([sx, sy]) => new THREE.Vector2(sx, Dof(sy, lvl))))
    const geo = new THREE.ExtrudeGeometry(shape, { depth: g.h / C, bevelEnabled: false })
    geo.rotateX(-Math.PI / 2) // (x, D, e) → (x, e, -D)
    geo.translate(0, lvl, 0)
    return geo
  }
  const D = Dof(g.base, lvl)
  const geo = new THREE.ShapeGeometry(new THREE.Shape(g.pts.map(([sx, sy]) => new THREE.Vector2(sx, Yof(sy, D)))))
  geo.translate(0, 0, -D)
  return geo
}

const loadTex = (url: string, premultiply = false) =>
  new Promise<THREE.Texture>((res, rej) =>
    new THREE.TextureLoader().load(
      url,
      (t) => {
        t.colorSpace = THREE.NoColorSpace
        t.premultiplyAlpha = premultiply
        t.minFilter = THREE.LinearMipmapLinearFilter // 畫面多半比原圖小，沒有 mipmap 會閃
        t.magFilter = THREE.LinearFilter
        t.generateMipmaps = true
        res(t)
      },
      undefined,
      () => rej(new Error(`texture ${url}`)),
    ),
  )

const glName = (gl: WebGL2RenderingContext) => {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
}

export async function createOfficeScene(canvas: HTMLCanvasElement, o: SceneOptions): Promise<OfficeScene> {
  // 自己先要 context：拿不到就丟錯，讓外面退回平面（three 自己要的話會印 console.error）
  const attrs: WebGLContextAttributes = { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'default', failIfMajorPerformanceCaveat: o.rejectSlow }
  const gl = canvas.getContext('webgl2', attrs)
  if (!gl) throw new Error('no-webgl2')
  if (o.rejectSlow && /swiftshader|llvmpipe|softpipe|basic render|software/i.test(glName(gl))) throw new Error('software-gl')
  const tex = await Promise.all([loadTex(o.urls.room, true), loadTex(o.urls.city), loadTex(o.urls.ada), loadTex(o.urls.adaN), loadTex(o.urls.milo), loadTex(o.urls.miloN)])
  const [tRoom, tCity, tAda, tAdaN, tMilo, tMiloN] = tex

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true })
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.setClearColor(0x0b1117)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-IMG_W / 2, IMG_W / 2, IMG_H / 2, -IMG_H / 2, 100, 6500)
  camera.position.copy(screenToWorld(IMG_W / 2, IMG_H / 2, -3000))
  camera.lookAt(screenToWorld(IMG_W / 2, IMG_H / 2, 0))
  camera.updateMatrixWorld()

  // ---- 燈與共用的 uniform
  const lamps = LAMPS.map((l, i) => {
    const D = Dof(l.base, l.lvl)
    return { ...l, pos: world(l.at[0], Yof(l.at[1], D), D), seed: i * 17.3 }
  })
  const shared = {
    uLampPos: { value: lamps.map((l) => l.pos) },
    uLampCol: { value: lamps.map((l) => new THREE.Vector3(...l.col)) },
    uLampRIB: { value: lamps.map((l) => new THREE.Vector3(l.r, l.I, l.I)) },
    uFlash: { value: 0 },
  }
  const uLampOcc = { value: LAMPS.map(() => new THREE.Vector2()) }
  const uChar = { value: [new THREE.Vector4(), new THREE.Vector4()] }
  const uTime = { value: 0 }
  const uParallax = { value: 0 }
  const uGain = { value: 1 }

  // ---- 房間
  const trash: { dispose: () => void }[] = [...tex]
  const paintMat = (backdrop: number) => {
    const m = new THREE.ShaderMaterial({
      vertexShader: paintVertex,
      fragmentShader: paintFragment(NL, NC),
      uniforms: { ...shared, uPaint: { value: tRoom }, uCity: { value: tCity }, uParallax, uTime, uC: { value: C }, uS: { value: S }, uChar, uLampOcc, uBackdrop: { value: backdrop } },
      side: THREE.DoubleSide,
    })
    trash.push(m)
    return m
  }
  const roomMat = paintMat(0)
  for (const g of GEOMETRY) {
    const geo = pieceGeo(g)
    trash.push(geo)
    const m = new THREE.Mesh(geo, roomMat)
    m.name = g.n
    scene.add(m)
  }
  // 保底畫布：放在所有幾何後面，幾何沒蓋到的像素由它補上
  const backGeo = new THREE.PlaneGeometry(IMG_W, IMG_H)
  trash.push(backGeo)
  const back = new THREE.Mesh(backGeo, paintMat(1))
  back.position.copy(screenToWorld(IMG_W / 2, IMG_H / 2, 2600))
  back.quaternion.copy(camera.quaternion)
  scene.add(back)

  // ---- 人物：直立薄片，高度除以 cos28° 抵銷俯角壓縮
  const makeSprite = (map: THREE.Texture, norm: THREE.Texture, w: number, h: number, footPad: number) => {
    const uFrame = { value: new THREE.Vector4(0, 0, 1, 1) }
    const uFlip = { value: 0 }
    const mat = new THREE.ShaderMaterial({
      vertexShader: spriteVertex,
      fragmentShader: spriteFragment(NL),
      uniforms: { ...shared, uMap: { value: map }, uNorm: { value: norm }, uFrame, uFlip, uGain, uAmbient: { value: new THREE.Vector3(0.8, 0.86, 0.98) } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const ghostMat = new THREE.ShaderMaterial({
      vertexShader: spriteVertex,
      fragmentShader: ghostFragment,
      uniforms: { uMap: { value: map }, uFrame, uFlip },
      transparent: true,
      depthWrite: false,
      depthFunc: THREE.GreaterDepth,
      side: THREE.DoubleSide,
    })
    const geo = new THREE.PlaneGeometry(1, 1)
    geo.translate(0, 0.5 - footPad, 0)
    trash.push(mat, ghostMat, geo)
    const mesh = new THREE.Mesh(geo, mat)
    const ghost = new THREE.Mesh(geo, ghostMat)
    ghost.renderOrder = 4
    mesh.add(ghost)
    mesh.scale.set(w, h / C, 1)
    scene.add(mesh)
    return { mesh, uFrame, uFlip }
  }
  const adaH = (CHAR_SCREEN_H * ATLAS.cellH) / ATLAS.figH
  const ada = makeSprite(tAda, tAdaN, (adaH * ATLAS.cellW) / ATLAS.cellH, adaH, (ATLAS.cellH - ATLAS.footY) / ATLAS.cellH)
  const miloH = (CHAR_SCREEN_H * MILO.tall * MILO.h) / MILO.figH
  const milo = makeSprite(tMilo, tMiloN, (miloH * MILO.w) / MILO.h, miloH, MILO.footPad / MILO.h)
  const place = (mesh: THREE.Mesh, w: Stand, pull: number) => mesh.position.copy(world(w.x, w.Y, w.D)).addScaledVector(DIR, -pull)
  const miloAt = standAt(o.milo.sx, o.milo.sy)
  place(milo.mesh, miloAt, BASE_PULL)
  const miloY = milo.mesh.position.y

  // ---- 情報板上的圖釘與卡片
  let decalMeshes: THREE.Mesh[] = []
  const clearDecals = () => {
    for (const m of decalMeshes) {
      scene.remove(m)
      m.geometry.dispose()
      ;(m.material as THREE.Material).dispose()
    }
    decalMeshes = []
  }

  // ---- 狀態
  let calm = false
  let still = false
  let held: (Pose & { sector?: number }) | null = null
  let time = 0
  let flash = 0
  let flashIn = 6 + Math.random() * 6
  let last: { sx: number; sy: number } | null = null
  let idle = 0
  let sector = o.facing === 1 ? 2 : -2
  let stand = standAt(0, 0)
  let pull = 0
  let row = 2
  let col = 1
  const chest = [new THREE.Vector3(), world(miloAt.x, miloAt.Y + 100, miloAt.D)]
  const near = (d: number) => 1 - Math.min(1, Math.max(0, (d - 380) / 380))

  function step(dt: number, given: Pose) {
    const p = held ?? given
    time += dt
    if (last) {
      const dx = p.sx - last.sx
      const dy = p.sy - last.sy
      if (Math.hypot(dx, dy) > 0.6) {
        sector = sectorOf(headingOf(dx, dy), sector)
        last = { sx: p.sx, sy: p.sy }
      }
    } else last = { sx: p.sx, sy: p.sy }
    idle = p.walking ? 0 : idle + dt
    if (idle > 0.12 && p.look) sector = sectorOf(headingOf(p.look[0] - p.sx, p.look[1] - p.sy), sector)
    if (held?.sector !== undefined) sector = held.sector
    stand = standAt(p.sx, p.sy)
    pull = pullAt(stand)
    place(ada.mesh, stand, pull)
    const a = atlasRow(sector)
    row = a.row
    col = p.walking ? p.frame % ATLAS.cols : 1
    ada.uFrame.value.set(col / ATLAS.cols, 1 - (row + 1) / ATLAS.rows, 1 / ATLAS.cols, 1 / ATLAS.rows)
    ada.uFlip.value = a.flip ? 1 : 0
    const adaFront = stand.D < miloAt.D
    ada.mesh.renderOrder = adaFront ? 3 : 2
    milo.mesh.renderOrder = adaFront ? 2 : 3
    milo.mesh.position.y = miloY + (calm ? 0 : Math.sin(time * 1.8) * 0.5)
    uChar.value[0].set(stand.x, stand.Y, -stand.D, still ? 0 : CHAR_SCREEN_H / C)
    uChar.value[1].set(miloAt.x, miloAt.Y, -miloAt.D, still ? 0 : (CHAR_SCREEN_H * MILO.tall) / C)
    chest[0].set(stand.x, stand.Y + 100, -stand.D)

    // 燈：極輕微的鎢絲閃動；離角色太遠的燈不替他算影子
    lamps.forEach((l, i) => {
      uLampOcc.value[i].set(still ? 0 : near(l.pos.distanceTo(chest[0])), still ? 0 : near(l.pos.distanceTo(chest[1])))
      const flick = calm || still ? 1 : 1 + 0.035 * Math.sin(time * 9.1 + l.seed) * Math.sin(time * 2.3 + l.seed * 3.1)
      shared.uLampRIB.value[i].y = l.I * flick
    })
    // 閃電：窗外先亮，室內靠幾何法線被照到。單次漸暗，不連閃；減少動態時不打
    if (calm || still) flash = 0
    else {
      flashIn -= dt
      if (flashIn < 0) {
        flash = 0.8
        flashIn = 16 + Math.random() * 18
      }
      flash *= Math.exp(-dt * (flash > 0.4 ? 8 : 3.2))
      if (flash < 0.002) flash = 0
    }
    shared.uFlash.value = flash
    uTime.value = still ? -1 : time
    uParallax.value = (p.sx / IMG_W - 0.5) * -28 * parallaxK
  }
  let parallaxK = 1.5 // 平面版的視差是 ±14 CSS px，換成原畫 px

  return {
    resize(w, h, dpr) {
      parallaxK = IMG_W / Math.max(1, w)
      renderer.setPixelRatio(Math.min(dpr || 1, 2))
      renderer.setSize(Math.max(1, w), Math.max(1, h), false)
    },
    render(dt, pose) {
      step(dt, pose)
      renderer.render(scene, camera)
    },
    setMood(m) {
      calm = m.calm
      uGain.value = m.dim ? 1.6 : 1
      clearDecals()
      for (const d of m.decals) {
        const geo = d.round ? new THREE.CircleGeometry(0.5, 20) : new THREE.PlaneGeometry(1, 1)
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: d.color, transparent: true, opacity: d.opacity, depthWrite: false }))
        mesh.position.copy(world(d.x, Yof(d.y, BOARD_D), BOARD_D))
        mesh.scale.set(d.w, d.h / C, 1)
        mesh.rotation.z = (-(d.rot ?? 0) * Math.PI) / 180
        mesh.renderOrder = 1
        scene.add(mesh)
        decalMeshes.push(mesh)
      }
    },
    async ready() {
      // 沒有這個擴充時 compileAsync 會印警告，直接編就好
      if (gl.getExtension('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera)
      else renderer.compile(scene, camera)
    },
    dispose() {
      clearDecals()
      trash.forEach((x) => x.dispose())
      renderer.dispose()
      if (!gl.isContextLost()) renderer.forceContextLoss() // 馬上還給瀏覽器，反覆進出辦公室才不會累積
    },
    probe() {
      const v = ada.mesh.position.clone().project(camera)
      return {
        stand,
        foot: [((v.x + 1) / 2) * IMG_W, ((1 - v.y) / 2) * IMG_H],
        pull,
        sector,
        row,
        frame: col,
        gl: glName(gl),
      }
    },
    debug(d) {
      if (d.still !== undefined) {
        still = d.still
        ada.mesh.visible = milo.mesh.visible = !still
        decalMeshes.forEach((m) => (m.visible = !still))
      }
      if (d.flash) flash = 0.8
      if (d.pose !== undefined) held = d.pose
    },
  }
}
