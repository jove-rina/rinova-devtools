import type { DevtoolsAvatar } from '../types'
import type { MascotBubble, MascotMood, MascotReaction } from './mascot'

type Cell = [number, number]

/** 原画上可单独动起来的部件（剑、尾巴、蝴蝶结……）；when 为空表示常驻，否则只在这些反应期间出现 */
export interface AvatarProp {
  at: Cell
  rows: string[]
  when?: MascotReaction[]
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
  /** 两只眼睛左上角坐标；w / h 为眼宽、眼高（默认 2 格）；happy 可覆盖左眼笑眼形状（相对坐标，右眼自动镜像） */
  eyes: { at: [Cell, Cell]; w: 1 | 2; h?: 2 | 3; ink: string; lid: string; glint?: string; happy?: Cell[] }
  /** 两格宽的嘴的左端坐标；shapes 可覆盖个别嘴形（相对坐标）；null 表示没有嘴 */
  mouth: { at: Cell; ink: string; shapes?: Partial<Record<'flat' | 'smile' | 'o' | 'frown', Cell[]>> } | null
  /** 笑时出现的腮红 */
  blush?: { at: Cell[]; color: string }
  /** 常态偶尔眨单眼（右眼） */
  wink?: boolean
  props?: Record<string, AvatarProp>
  /** 覆盖通用反应的表情与气泡；bubble 为 null 表示不出气泡 */
  reactions?: Partial<Record<MascotReaction, { face?: MascotMood; bubble?: MascotBubble | null }>>
  /** 覆盖情绪的常驻气泡 */
  moodBubbles?: Partial<Record<MascotMood, MascotBubble>>
}

/** 王子：棕色刺头、浓眉、红衣白领、蓝裤，左手持剑——挥剑、举剑致意、横剑格挡，剑身不时闪光 */
const PRINCE: AvatarArt = {
  id: 'prince',
  label: '王子',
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
  label: '公主',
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
  label: '肥猫',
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

/** 小白：左耳戴粉色蝴蝶结的白猫，粉鼻子、「ω」嘴、蓝项圈金铃铛——歪头、撒花、蝴蝶结弹起、铃铛叮当 */
const XIAOBAI: AvatarArt = {
  id: 'xiaobai',
  label: '小白',
  palette: {
    O: '#5a4a5e',
    W: '#ffffff',
    K: '#ffc2d4',
    N: '#ff8fb1',
    C: '#ffd0dc',
    B: '#6cb6ff',
    P: '#ff8fb8',
    p: '#e4609a',
    J: '#f5c542',
    j: '#c9952a'
  },
  rows: [
    '..OO........OO..',
    '..OKO......OKO..',
    '.OWKWOOOOOOWKWO.',
    '.OWWWWWWWWWWWWO.',
    '.OWWWWWWWWWWWWO.',
    '.OWWWWWWWWWWWWO.',
    'OOWWWWWWWWWWWWOO',
    '.OWWWWWWWWWWWWO.',
    'OOWCWWWNNWWWCWOO',
    '.OWWWWWWWWWWWWO.',
    '..OWWWWWWWWWWO..',
    '...OOBBBBBBOO...',
    '..OWWWWWWWWWWO..',
    '..OWWWWWWWWWWO..',
    '..OWWOWWWWOWWO..',
    '...OOOOOOOOOO...'
  ],
  eyes: { at: [[5, 6], [10, 6]], w: 1, ink: '#2b2b33', lid: '#ffffff' },
  mouth: {
    at: [7, 9],
    ink: '#5a4a5e',
    shapes: {
      flat: [[-1, 0], [0, 1], [1, 1], [2, 0]],
      smile: [[-2, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 0]]
    }
  },
  blush: { at: [[3, 8], [12, 8]], color: '#ff9ab5' },
  props: {
    bow: { at: [1, 0], rows: ['pP.Pp', 'PPpPP', 'pP.Pp'] },
    bell: { at: [7, 11], rows: ['JJ', 'jj'] }
  },
  reactions: { cheer: { face: 'happy', bubble: 'flower' } }
}

export const AVATAR_ART: Record<DevtoolsAvatar, AvatarArt> = {
  prince: PRINCE,
  princess: PRINCESS,
  cat: CAT,
  xiaobai: XIAOBAI
}
