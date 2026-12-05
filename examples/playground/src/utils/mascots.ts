import type { DevtoolsAvatar, MascotReaction } from '@rinova/devtools'

export interface MascotMeta {
  id: DevtoolsAvatar
  name: string
  roleZh: string
  roleEn: string
  reaction: MascotReaction
}

export const MASCOT_IDS: readonly DevtoolsAvatar[] = ['faye', 'prince', 'princess', 'cat']

export const MASCOT_META: Record<DevtoolsAvatar, MascotMeta> = {
  faye: {
    id: 'faye',
    name: 'Faye',
    roleZh: '默认 · 赛博少女',
    roleEn: 'Default · Cyber Girl',
    reaction: 'cheer'
  },
  prince: {
    id: 'prince',
    name: 'Prince',
    roleZh: '持剑王子',
    roleEn: 'Sword Prince',
    reaction: 'wave'
  },
  princess: {
    id: 'princess',
    name: 'Princess',
    roleZh: '皇冠公主',
    roleEn: 'Crown Princess',
    reaction: 'wave'
  },
  cat: {
    id: 'cat',
    name: 'Cat',
    roleZh: '招财橘猫',
    roleEn: 'Lucky Cat',
    reaction: 'cheer'
  }
}
