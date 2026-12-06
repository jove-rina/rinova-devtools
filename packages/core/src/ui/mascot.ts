/**
 * 像素角色（Mascot）：悬浮球与面板左上角品牌标共用。
 * 16×16 格原画见 mascot-avatars.ts；表情按眼 / 嘴锚点叠加图层；
 * 情绪（mood）是持续状态，反应（reaction）是叠加其上的一次性动作，结束后回到当前情绪。动效全部在 mascot.less。
 */
import { defineComponent } from './component'
import type { DevtoolsAvatar } from '../types'
import { AVATAR_ART, DEFAULT_AVATAR, type AvatarArt, type AvatarProp } from './mascot-avatars'

export type MascotMood = 'idle' | 'happy' | 'surprised' | 'alert' | 'sleep'
export type MascotReaction = 'hop' | 'nod' | 'notice' | 'talk' | 'wave' | 'cheer' | 'shock' | 'enter'

export const MASCOT_AVATARS: readonly DevtoolsAvatar[] = ['bot', 'faye', 'prince', 'princess', 'cat']
export const MASCOT_MOODS: readonly MascotMood[] = ['idle', 'happy', 'surprised', 'alert', 'sleep']
export const MASCOT_REACTIONS: readonly MascotReaction[] = ['hop', 'nod', 'notice', 'talk', 'wave', 'cheer', 'shock', 'enter']

export type MascotBubble =
  | 'heart'
  | 'hearts'
  | 'heartbreak'
  | 'spark'
  | 'diamond'
  | 'eq'
  | 'dots'
  | 'note'
  | 'alert'
  | 'zzz'
  | 'fish'
  | 'paw'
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
const BUBBLE_KINDS: Bubble[] = ['heart', 'hearts', 'heartbreak', 'spark', 'diamond', 'eq', 'dots', 'note', 'alert', 'zzz', 'fish', 'paw']
const MOTE_CELLS: [number, number][] = [[0, 1], [15, 1], [1, 6], [14, 7], [0, 12], [15, 13], [3, 15], [12, 15]]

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
  shock: { ms: 900, rank: 3, face: 'surprised', bubble: 'alert' },
  enter: { ms: 1250, rank: 2 }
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
  diamond: [block(0, -7, ['..W..', '.WCW.', 'WCCCW', '.WCW.', '..W..'], (c) => (c === 'W' ? '#ffffff' : '#6ff3ff'))],
  eq: [0, 1, 2, 3].map((i) => block(i * 2, -5, ['C', 'C', 'C', 'C'], () => '#6ff3ff')),
  dots: [block(0, -5, ['.BBBBBBB.', 'BBDBDBDBB', '.BBBBBBB.', '.BB......'], tone)],
  note: [block(0, -6, ['..BBB', '..B.B', '..B..', 'BBB..', 'BBB..'], tone)],
  alert: [block(1, -6, ['RR', 'RR', 'RR', '..', 'RR'], tone)],
  zzz: [block(0, -7, ['ZZZ', '..Z', '.Z.', 'Z..', 'ZZZ'], tone)],
  fish: [block(0, -4, ['.FFF.F', 'FDFFFF', '.FFF.F'], tone)],
  paw: [block(0, -5, ['.H.H.', 'H...H', '.HHH.', '.HHH.'], tone)]
}

/** 在 [x, x + w) × [y, y + h) 填色 */
function fill(out: Px[], x: number, y: number, w: number, h: number, color: string): void {
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) out.push([x + dx, y + dy, color])
}

function eyeCells(art: AvatarArt, kind: Eyes | 'lid' | 'wink'): Px[] {
  const { at, w, h = 2, ink, lid, glint, glintAt = [0, 0] } = art.eyes
  const out: Px[] = []
  at.forEach(([x, y], side) => {
    // 形象自定义眼形给的是左眼，右眼按眼宽镜像
    const shape = (cells: [number, number][], dy0: number) => {
      for (const [dx, dy] of cells) out.push([side === 0 ? x + dx : x + w - 1 - dx, y + dy0 + dy, ink])
    }
    if (kind === 'wink') {
      // 单眼眨：只盖右眼
      if (side === 1) {
        fill(out, x, y, w, h - 1, lid)
        fill(out, x, y + h - 1, w, 1, ink)
      }
      return
    }
    if (kind === 'open') {
      if (art.eyes.open) shape(art.eyes.open, 0)
      else fill(out, x, y, w, h, ink)
      if (glint) out.push([side === 0 ? x + glintAt[0] : x + w - 1 - glintAt[0], y + glintAt[1], glint])
    } else if (kind === 'lid') {
      // 眼睑：盖住整只眼，再画闭眼线（默认是最下一行）
      fill(out, x, y, w, h, lid)
      if (art.eyes.closed) shape(art.eyes.closed, 0)
      else fill(out, x, y + h - 1, w, 1, ink)
    } else if (kind === 'happy' && art.eyes.happy) {
      shape(art.eyes.happy, h - 2)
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
  return (shapes?.[kind] ?? MOUTH_SHAPES[kind]).map(([dx, dy, color]: [number, number, string?]): Px => [x + dx, y + dy, color ?? ink])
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

function svgNode<K extends 'g' | 'rect' | 'ellipse'>(tag: K, attrs: Record<string, number>, className?: string): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag) as SVGElementTagNameMap[K]
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value))
  if (className) node.setAttribute('class', className)
  return node
}

function entranceFx(): SVGGElement {
  const fx = svgNode('g', {}, 'rdt-mascot__fx')
  const scan = svgNode('g', {}, 'rdt-mascot__scan')
  scan.append(svgNode('rect', { x: 0, y: 0, width: GRID, height: 1 }), svgNode('rect', { x: 0, y: 1, width: GRID, height: 2 }, 'rdt-mascot__scan-trail'))
  const motes = svgNode('g', {}, 'rdt-mascot__motes')
  motes.append(...MOTE_CELLS.map(([x, y]) => svgNode('rect', { x, y, width: 1, height: 1 }, 'rdt-mascot__mote')))
  fx.append(scan, svgNode('ellipse', { cx: 8, cy: 15, rx: 6, ry: 1.4 }, 'rdt-mascot__ring'), motes)
  return fx
}

function setShown(el: Element, shown: boolean): void {
  if (shown) el.removeAttribute('hidden')
  else el.setAttribute('hidden', '')
}

/** 显隐切换；从隐藏变为显示时把其中的 CSS 动画拨回起点（隐藏期间动画可能已经跑完） */
function reveal(el: Element, shown: boolean): void {
  const was = !el.hasAttribute('hidden')
  setShown(el, shown)
  if (!shown || was) return
  for (const animation of el.getAnimations?.({ subtree: true }) ?? []) animation.currentTime = 0
}

export interface MascotInstance {
  readonly el: SVGSVGElement
  mood(): MascotMood
  avatar(): DevtoolsAvatar
  reaction(): MascotReaction | null
  setMood(mood: MascotMood): void
  setAvatar(avatar: DevtoolsAvatar): void
  /** 叠加一次性反应；rank 更低的反应在进行中的反应结束前被忽略 */
  react(kind: MascotReaction): void
  /** 入场：仅声明了 entrance 的形象播放；减少动效时不播 */
  enter(): void
  dispose(): void
}

export interface MascotOptions {
  avatar?: DevtoolsAvatar
  mood?: MascotMood
}

export interface MascotProps {
  avatar?: DevtoolsAvatar
  mood?: MascotMood
  reaction?: MascotReaction | null
  size?: number
  shadow?: boolean
  active?: boolean
  interactive?: boolean
  ariaLabel?: string
  onClick?: (event: MouseEvent) => void
}

const registry = new WeakMap<Element, MascotInstance>()

/** 由已挂载的 svg 或 Mascot 组件根节点取回实例 */
export function mascotOf(el: Element | null | undefined): MascotInstance | undefined {
  if (!el) return undefined
  const direct = registry.get(el)
  if (direct) return direct
  const inner = el.querySelector('.rdt-mascot')
  return inner ? registry.get(inner) : undefined
}

export function isAvatar(value: unknown): value is DevtoolsAvatar {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(AVATAR_ART, value)
}

export function createMascot(options: MascotOptions = {}): MascotInstance {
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
  svg.append(body, entranceFx(), ...Object.values(bubbles))

  let avatar: DevtoolsAvatar = isAvatar(options.avatar) ? options.avatar : DEFAULT_AVATAR
  let current: MascotMood = options.mood ?? 'idle'
  let reaction: MascotReaction | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let eyes = {} as Record<Eyes, SVGGElement>
  let mouth = {} as Record<Mouth, SVGGElement>
  let lid: SVGGElement
  let wink: SVGGElement | null = null
  let props: [SVGGElement, AvatarProp][] = []
  let gaze: SVGGElement
  let trickTimer: ReturnType<typeof setTimeout> | null = null
  let trick: string | null = null
  let trackAxis: 'xy' | 'x' = 'xy'
  let trackRaf = 0
  let pointer: [number, number] | null = null
  let tracking = false

  const reducedMotion = () =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

  // 眼睛跟随鼠标：按指针相对角色中心的方向平移 1 格（落在角色身上时直视）
  const followPointer = (): void => {
    trackRaf = 0
    if (!pointer || !svg.isConnected) return
    const rect = svg.getBoundingClientRect()
    if (!rect.width) return
    const step = (d: number, dead: number) => (Math.abs(d) < dead ? 0 : Math.sign(d))
    const dx = step(pointer[0] - (rect.left + rect.width / 2), rect.width * 0.6)
    const dy = trackAxis === 'x' ? 0 : step(pointer[1] - (rect.top + rect.height / 2), rect.height * 0.6)
    gaze.setAttribute('transform', `translate(${dx} ${dy})`)
  }
  const onPointer = (event: PointerEvent): void => {
    pointer = [event.clientX, event.clientY]
    if (!trackRaf) trackRaf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(followPointer) : 0
  }
  const setTracking = (on: boolean): void => {
    if (on === tracking || typeof window === 'undefined') return
    tracking = on
    if (on) window.addEventListener('pointermove', onPointer, { passive: true })
    else window.removeEventListener('pointermove', onPointer)
  }

  // 常态小把戏：隔 4–9 秒随机挑一个，只在常态且没有反应时上演
  const scheduleTrick = (): void => {
    if (trickTimer) clearTimeout(trickTimer)
    trickTimer = null
    svg.removeAttribute('data-trick')
    if (trick) {
      trick = null
      apply()
    }
    const tricks = AVATAR_ART[avatar].tricks
    if (!tricks || reducedMotion()) return
    trickTimer = setTimeout(() => {
      const names = Object.keys(tricks)
      if (current !== 'idle' || reaction) return scheduleTrick()
      const name = names[Math.floor(Math.random() * names.length)]
      trick = name
      svg.dataset.trick = name
      apply()
      trickTimer = setTimeout(scheduleTrick, tricks[name])
    }, 4000 + Math.random() * 5000)
  }

  const build = (): void => {
    const art = AVATAR_ART[avatar]
    eyes = Object.fromEntries(
      EYES.map((kind) => [kind, layer(eyeCells(art, kind), `rdt-mascot__eyes rdt-mascot__eyes--${kind}`)])
    ) as Record<Eyes, SVGGElement>
    mouth = Object.fromEntries(
      MOUTHS.map((kind) => [kind, layer(mouthCells(art, kind), `rdt-mascot__mouth rdt-mascot__mouth--${kind}`)])
    ) as Record<Mouth, SVGGElement>
    lid = layer(eyeCells(art, 'lid'), 'rdt-mascot__lid')
    gaze = document.createElementNS(SVG_NS, 'g')
    gaze.setAttribute('class', 'rdt-mascot__gaze')
    wink = art.wink ? layer(eyeCells(art, 'wink'), 'rdt-mascot__wink') : null
    const base = layer(block(0, 0, art.rows, (c) => art.palette[c]), 'rdt-mascot__base')
    props = Object.entries(art.props ?? {}).map(([name, prop]) => [
      layer(block(prop.at[0], prop.at[1], prop.rows, (c) => art.palette[c]), `rdt-mascot__prop rdt-mascot__prop--${name}`),
      prop
    ])
    const overEyes = props.filter(([, prop]) => prop.over).map(([el]) => el)
    gaze.append(...Object.values(eyes), lid, ...(wink ? [wink] : []), ...overEyes)
    body.replaceChildren(base, ...props.filter(([, prop]) => !prop.over).map(([el]) => el), gaze, ...Object.values(mouth))
    svg.dataset.avatar = avatar
    svg.dataset.mouth = art.mouth ? 'true' : 'false'
    trackAxis = art.track === 'x' ? 'x' : 'xy'
    setTracking(Boolean(art.track) && !reducedMotion())
    scheduleTrick()
  }

  const propShown = ({ when, moods, tricks }: AvatarProp): boolean => {
    if (!when && !moods && !tricks) return true
    if (!reaction && trick && tricks?.includes(trick)) return true
    return reaction ? Boolean(when?.includes(reaction)) : Boolean(moods?.includes(current))
  }

  const apply = (): void => {
    const art = AVATAR_ART[avatar]
    const spec = reaction ? REACTIONS[reaction] : null
    const over = reaction ? art.reactions?.[reaction] : undefined
    const face = FACES[over?.face ?? spec?.face ?? current]
    for (const kind of EYES) setShown(eyes[kind], kind === face.eyes)
    // 说话时额外叠上张嘴层，由 CSS 闪动成开合；无嘴部原画（如 bot）保持全部隐藏
    const mouthKind = over?.mouth ?? face.mouth
    for (const kind of MOUTHS) {
      setShown(mouth[kind], Boolean(art.mouth) && (kind === mouthKind || (!over?.mouth && kind === 'o' && reaction === 'talk')))
    }
    setShown(lid, face.lid !== 'none')
    lid.dataset.lid = face.lid
    if (wink) setShown(wink, face.eyes === 'open' && face.lid === 'blink')
    for (const [el, prop] of props) reveal(el, propShown(prop))
    const moodBubble = art.moodBubbles?.[current] ?? FACES[current].bubble
    const bubble = over && 'bubble' in over ? over.bubble : spec?.bubble ?? moodBubble
    for (const kind of BUBBLE_KINDS) reveal(bubbles[kind], kind === bubble)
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
    // 先摘掉再加回（气泡与部件也先藏起），保证同一反应连续触发时动画重播
    svg.removeAttribute('data-react')
    svg.removeAttribute('data-trick')
    trick = null
    for (const el of Object.values(bubbles)) setShown(el, false)
    for (const [el] of props) setShown(el, false)
    void svg.getBoundingClientRect()
    svg.dataset.react = kind
    apply()
    timer = setTimeout(endReaction, spec.ms)
  }

  build()
  apply()

  const mascot: MascotInstance = {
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
    enter: () => {
      if (AVATAR_ART[avatar].entrance && !reducedMotion()) react('enter')
    },
    dispose: () => {
      if (timer) clearTimeout(timer)
      if (trickTimer) clearTimeout(trickTimer)
      if (trackRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(trackRaf)
      timer = trickTimer = null
      trackRaf = 0
      setTracking(false)
    }
  }
  registry.set(svg, mascot)
  return mascot
}

/** 独立可挂载的像素角色组件（Native / Vue 3 / React 18+ 共用） */
export const Mascot = defineComponent<MascotProps, { click: MouseEvent }, HTMLElement>({
  name: 'Mascot',
  create(props, emit) {
    const host = document.createElement('span')
    host.className = 'rdt-mascot-host'

    const instance = createMascot({ avatar: props.avatar, mood: props.mood })
    const ground = document.createElement('span')
    ground.className = 'rdt-mascot-host__ground'
    ground.setAttribute('aria-hidden', 'true')

    host.append(instance.el, ground)

    let current = props
    let prevReaction: MascotReaction | null | undefined = undefined

    const triggerClick = (event: MouseEvent) => {
      if (current.interactive) {
        instance.react('cheer')
      }
      current.onClick?.(event)
      emit('click', event)
    }

    const onHostClick = (event: MouseEvent) => {
      if (!current.interactive && !current.onClick) return
      triggerClick(event)
    }

    const onHostKeyDown = (event: KeyboardEvent) => {
      if (!current.interactive && !current.onClick) return
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        host.click()
      }
    }

    host.addEventListener('click', onHostClick)
    host.addEventListener('keydown', onHostKeyDown)

    const update = (next: MascotProps) => {
      current = next
      const targetAvatar = next.avatar ?? DEFAULT_AVATAR
      if (targetAvatar !== instance.avatar()) {
        instance.setAvatar(targetAvatar)
      }
      const targetMood = next.mood ?? 'idle'
      if (targetMood !== instance.mood()) {
        instance.setMood(targetMood)
      }
      if (next.reaction && next.reaction !== prevReaction) {
        if (next.reaction === 'enter') instance.enter()
        else instance.react(next.reaction)
      }
      prevReaction = next.reaction

      const size = Math.max(16, next.size ?? 48)
      host.style.setProperty('--rdt-mascot-size', `${size}px`)
      ground.hidden = !next.shadow

      if (next.active) host.dataset.active = 'true'
      else delete host.dataset.active

      const isInteractive = Boolean(next.interactive || next.onClick)
      if (isInteractive) {
        host.dataset.interactive = 'true'
        host.setAttribute('role', 'button')
        host.tabIndex = 0
      } else {
        delete host.dataset.interactive
        host.removeAttribute('role')
        host.removeAttribute('tabindex')
      }

      if (next.ariaLabel) {
        host.setAttribute('aria-label', next.ariaLabel)
      } else if (isInteractive) {
        host.setAttribute('aria-label', AVATAR_ART[instance.avatar()].label)
      } else {
        host.removeAttribute('aria-label')
      }
    }

    update(props)

    return {
      el: host,
      update,
      dispose() {
        host.removeEventListener('click', onHostClick)
        host.removeEventListener('keydown', onHostKeyDown)
        instance.dispose()
      }
    }
  }
})
