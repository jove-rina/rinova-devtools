import type { DevtoolsAvatar } from '../types'
import type { MascotBubble, MascotMood, MascotReaction } from './mascot'
import { tr } from '../i18n/active'

type Cell = [number, number]
type MouthCell = Cell | [number, number, string]

/**
 * 原画上可单独动起来的部件（剑、尾巴、爱心眼……）。
 * when / moods / tricks 都不写表示常驻；写了 when 只在这些反应期间出现，写了 moods / tricks 只在没有反应、处于这些情绪或小把戏时出现。
 * over 为 true 的部件画在眼睛之上（放进 gaze 组，跟着眼睛一起移动），用来临时替换眼形。
 */
export interface AvatarProp {
  at: Cell
  rows: string[]
  when?: MascotReaction[]
  moods?: MascotMood[]
  tricks?: string[]
  over?: boolean
}

/**
 * 像素形象原画：16×16 格，每个字符一格，'.' 透明，其余字符查 palette 取色。
 * 表情图层不画在原画里，按 eyes / mouth 锚点由 mascot.ts 统一叠加，所以锚点周围必须是 lid 色（皮肤 / 毛色）。
 * 每个形象的招牌动作 = 部件（props）+ 对通用反应的表情 / 气泡覆盖（reactions）+ mascot.less 里按 data-avatar 写的动效。
 */
export interface AvatarArt {
  id: DevtoolsAvatar
  label: string
  palette: Record<string, string>
  rows: string[]
  /** 两只眼睛左上角坐标；w / h 为眼宽、眼高（默认 2 格）；open / closed / happy 可覆盖左眼的睁眼、闭眼、笑眼形状（相对坐标，右眼自动镜像） */
  eyes: {
    at: [Cell, Cell]
    w: 1 | 2
    h?: 2 | 3
    ink: string
    lid: string
    glint?: string
    /** 高光在左眼内的相对位置，默认左上 [0, 0]，右眼镜像 */
    glintAt?: Cell
    open?: Cell[]
    closed?: Cell[]
    happy?: Cell[]
  }
  /** 两格宽的嘴的左端坐标；shapes 可覆盖个别嘴形（相对坐标，第三项可单独指定该格颜色）；null 表示没有嘴 */
  mouth: { at: Cell; ink: string; shapes?: Partial<Record<'flat' | 'smile' | 'o' | 'frown', MouthCell[]>> } | null
  /** 笑时出现的腮红 */
  blush?: { at: Cell[]; color: string }
  /** 常态偶尔眨单眼（右眼） */
  wink?: boolean
  /** 眼睛跟随鼠标（按方向平移 1 格）；'x' 只左右看 */
  track?: boolean | 'x'
  /** 入场：挂载与切入时播放 enter 反应（扫描线显影、粒子汇聚、脚下光环、耳机灯开机），动效在 mascot.less */
  entrance?: boolean
  /** 常态下随机穿插的小把戏：名称 → 时长 ms；JS 写 data-trick，动效在 mascot.less */
  tricks?: Record<string, number>
  props?: Record<string, AvatarProp>
  /** 覆盖通用反应的表情、嘴形与气泡；bubble 为 null 表示不出气泡 */
  reactions?: Partial<
    Record<MascotReaction, { face?: MascotMood; mouth?: 'flat' | 'smile' | 'o' | 'frown'; bubble?: MascotBubble | null }>
  >
  /** 覆盖情绪的常驻气泡 */
  moodBubbles?: Partial<Record<MascotMood, MascotBubble>>
}

/** 王子：棕色刺头、浓眉、红衣白领、蓝裤，左手持剑——挥剑、举剑致意、横剑格挡，剑身不时闪光 */
const PRINCE: AvatarArt = {
  id: 'prince',
  get label() {
    return tr('avatar.prince')
  },
  palette: {
    O: '#1d1a26',
    H: '#8a4b2d',
    h: '#b8693f',
    S: '#f8cfa6',
    s: '#e3a882',
    R: '#e03a3a',
    r: '#a92626',
    W: '#ffffff',
    B: '#6f7889',
    P: '#3a6fe0',
    F: '#3b3f4c',
    X: '#e3e8ef',
    x: '#9aa6b6',
    G: '#f2c14e',
    Q: '#9fe6ff'
  },
  rows: [
    '....OO.OO.OO....',
    '...OhHOhHOhHO...',
    '..OHHhHHHHhHHO..',
    '..OHHHHHHHHHHO..',
    '..OHSHHSSHHSHO..',
    '..OSHHSSSSHHSO..',
    '..OSSSSSSSSSSO..',
    '..OSSSSSSSSSSO..',
    '..OsSSSSSSSSsO..',
    '...OSSSSSSSSO...',
    '....OOSSSSOO....',
    '...ORRRWWRRRO...',
    '..OSrRRRRRRrSO..',
    '...OBBBBBBBBO...',
    '...OPPPOOPPPO...',
    '...OFFFOOFFFO...'
  ],
  eyes: { at: [[5, 6], [10, 6]], w: 1, ink: '#1d1a26', lid: '#f8cfa6' },
  mouth: { at: [7, 9], ink: '#a8452f' },
  blush: { at: [[4, 8], [11, 8]], color: '#f59a9a' },
  props: {
    sword: { at: [0, 2], rows: ['.X.', 'xX.', 'xX.', 'xX.', 'xX.', 'xX.', 'xX.', 'xX.', 'xX.', 'xX.', 'GGG', '.h.'] },
    glint: { at: [1, 10], rows: ['W'] },
    slash: {
      at: [2, -3],
      rows: ['..WQQQQQQ....', '.Q.......QQ..', 'Q..........Q.', '............Q'],
      when: ['cheer']
    }
  },
  reactions: { wave: { face: 'happy', bubble: 'spark' } }
}

/** 公主：小皇冠、金色长卷发带高光、闪亮大眼与睫毛、粉色蓬蓬裙——比心、转圈、唱歌、心碎、眨单眼 */
const PRINCESS: AvatarArt = {
  id: 'princess',
  get label() {
    return tr('avatar.princess')
  },
  palette: {
    O: '#7a4a1e',
    G: '#f5c542',
    J: '#ff5c8a',
    Y: '#f7d348',
    y: '#fff3a6',
    d: '#d9a62a',
    S: '#ffe4d2',
    C: '#ffb3ba',
    L: '#3b2a1e',
    W: '#ffffff',
    P: '#f78fb3',
    p: '#e8689a',
    H: '#e5484d'
  },
  rows: [
    '.....G.GG.G.....',
    '....OGGJJGGO....',
    '...OYYYYYYYYO...',
    '..OYYyyYYYYYYO..',
    '.OYYYYYYYYYYYYO.',
    '.OYYSSSSSSSSYYO.',
    '.OYLSSSSSSSSLYO.',
    '.OYYSSSSSSSSYYO.',
    '.OYYCSSSSSSCYYO.',
    '.OyYOSSSSSSOYyO.',
    'OYYYYOSSSSOYYYYO',
    'OYdYOWPPPPWOYdYO',
    '.OYOPPPHHPPPOYO.',
    '.OYOPPPPPPPPOYO.',
    '..OPPPPPPPPPPO..',
    '.OPpPpPpPpPpPpO.'
  ],
  eyes: { at: [[5, 6], [9, 6]], w: 2, ink: '#3b2a1e', lid: '#ffe4d2', glint: '#ffffff', happy: [[0, 0], [1, 0], [-1, 1]] },
  mouth: { at: [7, 9], ink: '#e8707e' },
  blush: { at: [[4, 8], [11, 8]], color: '#ff8fa3' },
  wink: true,
  props: {
    hands: { at: [5, 10], rows: ['HH..HH', 'HHHHHH', 'SHHHHS', '.SHHS.'], when: ['wave'] }
  },
  reactions: {
    wave: { face: 'happy', bubble: 'hearts' },
    talk: { bubble: 'note' },
    shock: { face: 'surprised', bubble: 'heartbreak' }
  },
  moodBubbles: { alert: 'heartbreak' }
}

/** 肥猫：橘色虎斑、圆眼、「ω」嘴、尾巴一直摇——招财猫招手、肚皮弹、炸毛、甩尾巴 */
const CAT: AvatarArt = {
  id: 'cat',
  get label() {
    return tr('avatar.fatCat')
  },
  palette: {
    O: '#1b1b1f',
    A: '#f08a2c',
    a: '#9a4a1e',
    W: '#ffffff',
    K: '#f5a3a8',
    N: '#f27fa0',
    C: '#ff8fb1'
  },
  rows: [
    '..OO........OO..',
    '..OKO......OKO..',
    '..OKAOOOOOOAKO..',
    '..OAAAaAAaAAAO..',
    '.OAAAAaAAaAAAAO.',
    '.OAAAAAWWAAAAAO.',
    '.OAAAAWWWWAAAAO.',
    'OOAAAAWWWWAAAAOO',
    '.OACWWWNNWWWCAO.',
    'OOAWWWWWWWWWWAOO',
    '..OOWWWWWWWWOO..',
    '..OAWWWWWWWWAO..',
    '.OAaAWWWWWWAaAO.',
    '..OAAWWWWWWAAAO.',
    '..OAWWOWWOWWAAO.',
    '.OOOOOOOOOOOOOO.'
  ],
  eyes: { at: [[4, 5], [10, 5]], w: 2, h: 3, ink: '#1b1b1f', lid: '#f08a2c', glint: '#ffffff' },
  mouth: {
    at: [7, 9],
    ink: '#1b1b1f',
    shapes: {
      flat: [[-1, 0], [0, 1], [1, 1], [2, 0]],
      smile: [[-2, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 0]]
    }
  },
  blush: { at: [[3, 8], [12, 8]], color: '#ff6f9c' },
  props: {
    tail: { at: [0, 10], rows: ['O.', 'AO', 'aO', 'AO', 'aO'] },
    paw: { at: [13, 6], rows: ['.O.', 'OWO', 'OWO', 'OKO'], when: ['wave'] }
  },
  reactions: {
    wave: { face: 'happy', bubble: 'spark' },
    cheer: { face: 'happy', bubble: 'fish' },
    talk: { bubble: 'paw' }
  }
}

/**
 * Faye：红发齐刘海短发、戴发光耳机的赛博少女。白皙皮肤、灰蓝眼带眼线、红唇；黑色机械项圈，黑色战衣配白色护甲、金色肩章与红色指示灯。
 * 性格高冷优雅：动作少而慢、幅度小，靠侧目、歪头、挑眉似的浅笑、甩发和耳机灯光表达情绪，从不蹦跳。
 */
const FAYE: AvatarArt = {
  id: 'faye',
  label: 'Faye',
  palette: {
    K: '#1d1f27',
    k: '#4a5060',
    M: '#c3c8d2',
    R: 'hair',
    r: 'hair-hi',
    d: 'hair-lo',
    S: '#fde4d8',
    s: '#efc2b1',
    B: '#2b2e38',
    W: '#e8ebf0',
    w: '#9aa3b2',
    G: '#d9b25a',
    X: '#ff3b3b',
    C: '#6ff3ff'
  },
  rows: [
    '.....kkkkkk.....',
    '...kkRRRRRRkk...',
    '..kRRrrRRRRRRk..',
    '.kRRrRRRRRRRRRk.',
    '.kRRRRRRRRRRRdk.',
    'kkRRRdRRRRdRRRkk',
    'kMRRSSSSSSSSRRMk',
    'kMRRSSSSSSSSRRMk',
    'kkRRSSSSSSSSRdkk',
    '..RRSSSSSSSSRd..',
    '..dRRSSSSSSRRd..',
    '..dRR.sSSs.RRd..',
    '..BBBKKMMKKBBB..',
    '.WWWWBBKKBBBGGG.',
    'WWXwWBBBBWBBBGGB',
    'WwXwBBBBWWBXBBBB'
  ],
  eyes: {
    at: [[5, 6], [9, 6]],
    w: 2,
    ink: '#2b3346',
    lid: '#fde4d8',
    glint: '#8fb3d9',
    glintAt: [1, 0],
    open: [[-1, 0], [0, 0], [1, 0], [0, 1], [1, 1]],
    closed: [[-1, 0], [0, 1], [1, 1]],
    happy: [[-1, 1], [0, 0], [1, 1]]
  },
  mouth: {
    at: [7, 9],
    ink: '#d9455c',
    shapes: {
      smile: [[-1, 0], [0, 1], [1, 1], [2, 0]],
      frown: [[0, 0], [1, 0]]
    }
  },
  wink: true,
  track: 'x',
  entrance: true,
  tricks: { flip: 1400, tune: 1600, sigh: 1800, scan: 1200, wink: 900 },
  props: {
    glow: { at: [0, 6], rows: ['C..............C', 'C..............C'] },
    twinkle: { at: [12, 2], rows: ['.W.', 'WCW', '.W.'], when: ['wave'] },
    swish: { at: [-3, 6], rows: ['.rrr', 'r...', 'r...', '.r..'], when: ['cheer'], tricks: ['flip'] },
    scan: { at: [3, 6], rows: ['CCCCCCCCCC'], when: ['notice'], tricks: ['scan'], over: true }
  },
  reactions: {
    wave: { face: 'happy', bubble: null },
    cheer: { face: 'happy', bubble: 'diamond' },
    talk: { mouth: 'flat', bubble: 'eq' },
    notice: { bubble: null }
  }
}

/**
 * BOT（精密悬浮探针 / Hover Probe · 新默认形象）：
 * 陶瓷白护甲 + 黑曜石曲面面罩 + 主题联动 LED 像素眼 + 底部等离子悬浮推进器。
 */
const BOT: AvatarArt = {
  id: 'bot',
  get label() {
    return tr('avatar.bot')
  },
  palette: {
    O: '#1b1f2a',
    W: '#eef2f8',
    M: '#94a3b8',
    D: '#475569',
    V: '#0c1018',
    C: 'led'
  },
  rows: [
    '.......CC.......',
    '.......OO.......',
    '....OOOOOOOO....',
    '...OWWWWWWWWO...',
    '..OWWVVVVVVWWO..',
    '.OOVVVVVVVVVVOO.',
    '.OCVVVVVVVVVVCO.',
    '.OCVVVVVVVVVVCO.',
    '.OOVVVVVVVVVVOO.',
    '..OMWWWWWWWWMO..',
    '...OOMMMMMMOO...',
    '..OOWWMMMMWWOO..',
    '..OWMMCCCCMMWO..',
    '...OOMMMMMMOO...',
    '.....OODDOO.....',
    '................'
  ],
  eyes: {
    at: [[5, 6], [9, 6]],
    w: 2,
    h: 2,
    ink: 'led',
    lid: '#0c1018',
    glint: '#ffffff',
    closed: [[-1, 1], [0, 1], [1, 1]],
    happy: [[-1, 1], [0, 0], [1, 1]]
  },
  mouth: null,
  track: true,
  entrance: true,
  props: {
    thruster: { at: [6, 15], rows: ['CCCC'] },
    scan: { at: [3, 5], rows: ['CCCCCCCCCC'], when: ['notice'], over: true }
  },
  reactions: {
    wave: { face: 'happy', bubble: 'spark' },
    cheer: { face: 'happy', bubble: 'diamond' },
    notice: { bubble: null },
    talk: { bubble: 'eq' }
  }
}

export const DEFAULT_AVATAR: DevtoolsAvatar = 'bot'

export const AVATAR_ART: Record<DevtoolsAvatar, AvatarArt> = {
  bot: BOT,
  faye: FAYE,
  prince: PRINCE,
  princess: PRINCESS,
  cat: CAT
}
