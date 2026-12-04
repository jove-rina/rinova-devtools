/**
 * 像素角色（Mascot）：悬浮球与面板左上角品牌标共用。
 * 16×16 格原画见 mascot-avatars.ts；表情按眼 / 嘴锚点叠加图层；
 * 情绪（mood）是持续状态，反应（reaction）是叠加其上的一次性动作，结束后回到当前情绪。动效全部在 mascot.less。
 */
import type { DevtoolsAvatar } from '../types'
import { AVATAR_ART, type AvatarArt } from './mascot-avatars'

export type MascotMood = 'idle' | 'happy' | 'surprised' | 'alert' | 'sleep'
export type MascotReaction = 'hop' | 'nod' | 'notice' | 'talk' | 'wave' | 'cheer' | 'shock'

export type MascotBubble =
  | 'heart'
  | 'hearts'
  | 'heartbreak'
  | 'spark'
  | 'dots'
  | 'note'
  | 'alert'
  | 'zzz'
  | 'fish'
  | 'paw'
  | 'flower'
type Bubble = MascotBubble
type Eyes = 'open' | 'happy' | 'wide'
type Mouth = 'flat' | 'smile' | 'o' | 'frown'
type Lid = 'none' | 'blink' | 'closed'
/** color 以 # 开头时直接填色（原画色），否则是气泡 tone，走 --rdt-mascot-* Token */
type Px = [x: number, y: number, color: string]

const GRID = 16
const SVG_NS = 'http://www.w3.org/2000/svg'
const EYES: Eyes[] = ['open', 'happy', 'wide']
const MOUTHS: Mouth[] = ['flat', 'smile', 'o', 'frown']
const BUBBLE_KINDS: Bubble[] = ['heart', 'hearts', 'heartbreak', 'spark', 'dots', 'note', 'alert', 'zzz', 'fish', 'paw', 'flower']

const FACES: Record<MascotMood, { eyes: Eyes; mouth: Mouth; lid: Lid; bubble: Bubble | null }> = {
  idle: { eyes: 'open', mouth: 'flat', lid: 'blink', bubble: null },
  happy: { eyes: 'happy', mouth: 'smile', lid: 'none', bubble: null },
  surprised: { eyes: 'wide', mouth: 'o', lid: 'none', bubble: null },
  alert: { eyes: 'open', mouth: 'frown', lid: 'blink', bubble: 'alert' },
  sleep: { eyes: 'open', mouth: 'flat', lid: 'closed', bubble: 'zzz' }
}

/** rank 高的反应不会被 rank 低的打断 */
const REACTIONS: Record<MascotReaction, { ms: number; rank: number; face?: MascotMood; bubble?: Bubble }> = {
  hop: { ms: 320, rank: 0 },
  nod: { ms: 360, rank: 1 },
  notice: { ms: 560, rank: 1 },
  talk: { ms: 1000, rank: 2, bubble: 'dots' },
  wave: { ms: 1000, rank: 2, face: 'happy', bubble: 'heart' },
  cheer: { ms: 1000, rank: 2, face: 'happy', bubble: 'spark' },
  shock: { ms: 900, rank: 3, face: 'surprised', bubble: 'alert' }
}

/** 切入这些情绪时弹跳一次 */
const HOP_MOODS: ReadonlySet<MascotMood> = new Set(['happy', 'surprised', 'alert'])

/** 以 (x, y) 为左上角绘制字符块；map 把字符转成颜色，'.' 透明 */
function block(x: number, y: number, rows: string[], map: (c: string) => string): Px[] {
  return rows.flatMap((row, dy) =>
    [...row].flatMap((c, dx): Px[] => (c === '.' ? [] : [[x + dx, y + dy, map(c)]]))
  )
}

const BUBBLE_TONE: Record<string, string> = {
  H: 'heart',
  S: 'spark',
  B: 'bubble',
  D: 'bubble-ink',
  R: 'alert',
  Z: 'zzz',
  F: 'fish'
}
const tone = (c: string) => BUBBLE_TONE[c]

/**
 * 气泡画在头顶左上方的 viewBox 之外（svg overflow: visible），避开右上角错误计数角标。
 * 一个气泡可由多块组成（心碎的两半、两颗爱心、两朵花），每块是一个 part，可单独做动效。
 */
const BUBBLES: Record<Bubble, Px[][]> = {
  heart: [block(0, -5, ['.H.H.', 'HHHHH', '.HHH.', '..H..'], tone)],
  hearts: [block(0, -3, ['H.H', '.H.'], tone), block(3, -6, ['H.H', 'HHH', '.H.'], tone)],
  heartbreak: [
    block(0, -5, ['.H...', 'HHH..', '.H...', '..H..'], tone),
    block(0, -5, ['...H.', '...HH', '..HH.', '.....'], tone)
  ],
  spark: [block(0, -6, ['..S..', '..S..', 'SS.SS', '..S..', '..S..'], tone)],
  dots: [block(0, -5, ['.BBBBBBB.', 'BBDBDBDBB', '.BBBBBBB.', '.BB......'], tone)],
  note: [block(0, -6, ['..BBB', '..B.B', '..B..', 'BBB..', 'BBB..'], tone)],
  alert: [block(1, -6, ['RR', 'RR', 'RR', '..', 'RR'], tone)],
  zzz: [block(0, -7, ['ZZZ', '..Z', '.Z.', 'Z..', 'ZZZ'], tone)],
  fish: [block(0, -4, ['.FFF.F', 'FDFFFF', '.FFF.F'], tone)],
  paw: [block(0, -5, ['.H.H.', 'H...H', '.HHH.', '.HHH.'], tone)],
  flower: [block(0, -4, ['.H.', 'HSH', '.H.'], tone), block(4, -7, ['.H.', 'HSH', '.H.'], tone)]
}

/** 在 [x, x + w) × [y, y + h) 填色 */
function fill(out: Px[], x: number, y: number, w: number, h: number, color: string): void {
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) out.push([x + dx, y + dy, color])
}

function eyeCells(art: AvatarArt, kind: Eyes | 'lid' | 'wink'): Px[] {
  const { at, w, h = 2, ink, lid, glint } = art.eyes
  const out: Px[] = []
  at.forEach(([x, y], side) => {
    if (kind === 'wink') {
      // 单眼眨：只盖右眼
      if (side === 1) {
        fill(out, x, y, w, h - 1, lid)
        fill(out, x, y + h - 1, w, 1, ink)
      }
      return
    }
    if (kind === 'open') {
      fill(out, x, y, w, h, ink)
      if (glint) out.push([x, y, glint])
    } else if (kind === 'lid') {
      // 眼睑：盖住上方各行，只留最下一行作闭眼线
      fill(out, x, y, w, h - 1, lid)
      fill(out, x, y + h - 1, w, 1, ink)
    } else if (kind === 'happy' && art.eyes.happy) {
      // 形象自定义笑眼：给的是左眼形状，右眼按眼宽镜像
      for (const [dx, dy] of art.eyes.happy) out.push([side === 0 ? x + dx : x + w - 1 - dx, y + h - 2 + dy, ink])
    } else if (kind === 'happy') {
      // 「^」笑眼：顶在倒数第二行，两脚落在最后一行
      fill(out, x, y + h - 2, w, 1, ink)
      out.push([x - 1, y + h - 1, ink], [x + w, y + h - 1, ink])
    } else {
      // 惊讶：眼睛向外侧各扩一格，并点上高光
      const x0 = side === 0 ? x - 1 : x
      fill(out, x0, y, w + 1, h, ink)
      out.push([x0, y, glint ?? '#ffffff'])
    }
  })
  if (kind === 'happy' && art.blush) for (const [bx, by] of art.blush.at) out.push([bx, by, art.blush.color])
  return out
}

const MOUTH_SHAPES: Record<Mouth, [number, number][]> = {
  flat: [[0, 0], [1, 0]],
  smile: [[-1, 0], [2, 0], [0, 1], [1, 1]],
  o: [[0, 0], [1, 0], [0, 1], [1, 1]],
  frown: [[0, 0], [1, 0], [-1, 1], [2, 1]]
}

function mouthCells(art: AvatarArt, kind: Mouth): Px[] {
  if (!art.mouth) return []
  const { at: [x, y], ink, shapes } = art.mouth
  return (shapes?.[kind] ?? MOUTH_SHAPES[kind]).map(([dx, dy]): Px => [x + dx, y + dy, ink])
}

function layer(px: Px[], className: string): SVGGElement {
  const g = document.createElementNS(SVG_NS, 'g')
  g.setAttribute('class', className)
  const byColor = new Map<string, string>()
  for (const [x, y, color] of px) byColor.set(color, `${byColor.get(color) ?? ''}M${x} ${y}h1v1h-1z`)
  for (const [color, d] of byColor) {
    const path = document.createElementNS(SVG_NS, 'path')
    if (color.startsWith('#')) path.setAttribute('fill', color)
    else path.setAttribute('class', `rdt-mascot__px--${color}`)
    path.setAttribute('d', d)
    g.appendChild(path)
  }
  return g
}

function group(parts: Px[][], className: string): SVGGElement {
  const g = document.createElementNS(SVG_NS, 'g')
  g.setAttribute('class', className)
  parts.forEach((px, index) => g.appendChild(layer(px, `rdt-mascot__part rdt-mascot__part--${index}`)))
  return g
}

function setShown(el: Element, shown: boolean): void {
  if (shown) el.removeAttribute('hidden')
  else el.setAttribute('hidden', '')
}

export interface Mascot {
  readonly el: SVGSVGElement
  mood(): MascotMood
  avatar(): DevtoolsAvatar
  reaction(): MascotReaction | null
  setMood(mood: MascotMood): void
  setAvatar(avatar: DevtoolsAvatar): void
  /** 叠加一次性反应；rank 更低的反应在进行中的反应结束前被忽略 */
  react(kind: MascotReaction): void
  dispose(): void
}

export interface MascotOptions {
  avatar?: DevtoolsAvatar
  mood?: MascotMood
}

const registry = new WeakMap<Element, Mascot>()

/** 由已挂载的 svg 取回实例（壳层用来驱动标题栏里的品牌标） */
export function mascotOf(el: Element | null | undefined): Mascot | undefined {
  return el ? registry.get(el) : undefined
}

export function isAvatar(value: unknown): value is DevtoolsAvatar {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(AVATAR_ART, value)
}

export function createMascot(options: MascotOptions = {}): Mascot {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('class', 'rdt-mascot')
  svg.setAttribute('viewBox', `0 0 ${GRID} ${GRID}`)
  svg.setAttribute('shape-rendering', 'crispEdges')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')

  const body = document.createElementNS(SVG_NS, 'g')
  body.setAttribute('class', 'rdt-mascot__body')
  const bubbles = Object.fromEntries(
    BUBBLE_KINDS.map((kind) => [kind, group(BUBBLES[kind], `rdt-mascot__bubble rdt-mascot__bubble--${kind}`)])
  ) as Record<Bubble, SVGGElement>
  svg.append(body, ...Object.values(bubbles))

  let avatar: DevtoolsAvatar = isAvatar(options.avatar) ? options.avatar : 'prince'
  let current: MascotMood = options.mood ?? 'idle'
  let reaction: MascotReaction | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let eyes = {} as Record<Eyes, SVGGElement>
  let mouth = {} as Record<Mouth, SVGGElement>
  let lid: SVGGElement
  let wink: SVGGElement | null = null
  let props: [SVGGElement, MascotReaction[] | undefined][] = []

  const build = (): void => {
    const art = AVATAR_ART[avatar]
    eyes = Object.fromEntries(
      EYES.map((kind) => [kind, layer(eyeCells(art, kind), `rdt-mascot__eyes rdt-mascot__eyes--${kind}`)])
    ) as Record<Eyes, SVGGElement>
    mouth = Object.fromEntries(
      MOUTHS.map((kind) => [kind, layer(mouthCells(art, kind), `rdt-mascot__mouth rdt-mascot__mouth--${kind}`)])
    ) as Record<Mouth, SVGGElement>
    lid = layer(eyeCells(art, 'lid'), 'rdt-mascot__lid')
    const gaze = document.createElementNS(SVG_NS, 'g')
    gaze.setAttribute('class', 'rdt-mascot__gaze')
    wink = art.wink ? layer(eyeCells(art, 'wink'), 'rdt-mascot__wink') : null
    gaze.append(...Object.values(eyes), lid, ...(wink ? [wink] : []))
    const base = layer(block(0, 0, art.rows, (c) => art.palette[c]), 'rdt-mascot__base')
    props = Object.entries(art.props ?? {}).map(([name, prop]) => [
      layer(block(prop.at[0], prop.at[1], prop.rows, (c) => art.palette[c]), `rdt-mascot__prop rdt-mascot__prop--${name}`),
      prop.when
    ])
    body.replaceChildren(base, ...props.map(([el]) => el), gaze, ...Object.values(mouth))
    svg.dataset.avatar = avatar
    svg.dataset.mouth = art.mouth ? 'true' : 'false'
  }

  const apply = (): void => {
    const art = AVATAR_ART[avatar]
    const spec = reaction ? REACTIONS[reaction] : null
    const over = reaction ? art.reactions?.[reaction] : undefined
    const face = FACES[over?.face ?? spec?.face ?? current]
    for (const kind of EYES) setShown(eyes[kind], kind === face.eyes)
    // 说话时额外叠上张嘴层，由 CSS 闪动成开合
    for (const kind of MOUTHS) setShown(mouth[kind], kind === face.mouth || (kind === 'o' && reaction === 'talk'))
    setShown(lid, face.lid !== 'none')
    lid.dataset.lid = face.lid
    if (wink) setShown(wink, face.eyes === 'open' && face.lid === 'blink')
    for (const [el, when] of props) setShown(el, !when || (reaction !== null && when.includes(reaction)))
    const moodBubble = art.moodBubbles?.[current] ?? FACES[current].bubble
    const bubble = over && 'bubble' in over ? over.bubble : spec?.bubble ?? moodBubble
    for (const kind of BUBBLE_KINDS) setShown(bubbles[kind], kind === bubble)
    svg.dataset.mood = current
  }

  const endReaction = (): void => {
    timer = null
    reaction = null
    svg.removeAttribute('data-react')
    apply()
  }

  const react = (kind: MascotReaction): void => {
    const spec = REACTIONS[kind]
    if (reaction && REACTIONS[reaction].rank > spec.rank) return
    if (timer) clearTimeout(timer)
    reaction = kind
    // 先摘掉再加回，保证同一反应连续触发时动画重播
    svg.removeAttribute('data-react')
    void svg.getBoundingClientRect()
    svg.dataset.react = kind
    apply()
    timer = setTimeout(endReaction, spec.ms)
  }

  build()
  apply()

  const mascot: Mascot = {
    el: svg as SVGSVGElement,
    mood: () => current,
    avatar: () => avatar,
    reaction: () => reaction,
    setMood: (mood) => {
      if (mood === current) return
      current = mood
      apply()
      if (HOP_MOODS.has(mood)) react('hop')
    },
    setAvatar: (next) => {
      if (!isAvatar(next) || next === avatar) return
      avatar = next
      build()
      apply()
    },
    react,
    dispose: () => {
      if (timer) clearTimeout(timer)
      timer = null
    }
  }
  registry.set(svg, mascot)
  return mascot
}
