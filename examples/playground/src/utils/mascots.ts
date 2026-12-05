import type { DevtoolsAvatar, MascotReaction } from '@rinova/devtools'

export interface MascotMeta {
  id: DevtoolsAvatar
  name: string
  roleZh: string
  roleEn: string
  reaction: MascotReaction
}

export const MASCOT_IDS: readonly DevtoolsAvatar[] = ['bot', 'faye', 'prince', 'princess', 'cat']

export const MASCOT_META: Record<DevtoolsAvatar, MascotMeta> = {
  bot: {
    id: 'bot',
    name: 'BOT',
    roleZh: '默认 · 悬浮探针',
    roleEn: 'Default · Hover Probe',
    reaction: 'cheer'
  },
  faye: {
    id: 'faye',
    name: 'Faye',
    roleZh: '赛博少女',
    roleEn: 'Cyber Girl',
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
