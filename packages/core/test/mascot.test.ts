import { promises as fs } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMascot, mascotOf, type MascotMood } from '../src/ui/mascot'
import { AVATAR_ART } from '../src/ui/mascot-avatars'
import { mount } from '../src/ui/component'
import { TitleBar } from '../src/ui/shell-chrome'
import type { DevtoolsAvatar } from '../src/types'
import { click, mountDevtools, q, qa, shadow, tick } from './helpers'

const stylesDir = path.resolve(process.cwd(), 'src/styles')
const realFetch = window.fetch

afterEach(() => {
  window.fetch = realFetch
  vi.useRealTimers()
})

/** 当前可见的表情图层（取每个图层的修饰类，原画底图除外） */
function visibleLayers(svg: Element): string[] {
  return [...svg.querySelectorAll('.rdt-mascot__body g:not(.rdt-mascot__gaze):not(.rdt-mascot__prop)')]
    .filter((g) => !g.hasAttribute('hidden') && g.getAttribute('class') !== 'rdt-mascot__base')
    .map((g) => g.getAttribute('class')!.split(' ').pop()!)
}

const bubble = (svg: Element) =>
  [...svg.querySelectorAll('.rdt-mascot__bubble')]
    .filter((g) => !g.hasAttribute('hidden'))
    .map((g) => g.getAttribute('class')!.split('--').pop())

const savedUi = (prefix: string) => JSON.parse(localStorage.getItem(`${prefix}:ui`) ?? '{}')
const launcherMascot = () => q<SVGSVGElement>('.rdt-launcher .rdt-mascot')
const titleMascot = () => q<SVGSVGElement>('.rdt-brand__mark .rdt-mascot')

describe('像素角色 createMascot', () => {
  it('四个形象都是 16×16 原画（部件颜色齐全），默认王子常态：睁眼、平嘴、眨眼层待命、无气泡', () => {
    for (const art of Object.values(AVATAR_ART)) {
      expect(art.rows).toHaveLength(16)
      for (const row of art.rows) expect(row).toHaveLength(16)
      const pixels = [art.rows, ...Object.values(art.props ?? {}).map((prop) => prop.rows)].flat().join('').replace(/\./g, '')
      for (const c of pixels) expect(art.palette[c], `${art.id} 缺少颜色 ${c}`).toBeTruthy()
    }
    const { el, mood, avatar } = createMascot()
    expect(el.getAttribute('viewBox')).toBe('0 0 16 16')
    expect(el.getAttribute('shape-rendering')).toBe('crispEdges')
    expect(avatar()).toBe('prince')
    expect(el.dataset.avatar).toBe('prince')
    expect(mood()).toBe('idle')
    expect(visibleLayers(el).sort()).toEqual(['rdt-mascot__eyes--open', 'rdt-mascot__lid', 'rdt-mascot__mouth--flat'].sort())
    expect(el.querySelector('.rdt-mascot__lid')?.getAttribute('data-lid')).toBe('blink')
    expect(bubble(el)).toEqual([])
  })

  it('每种情绪只显示对应的眼睛、嘴和气泡', () => {
    const { el, setMood } = createMascot()
    const expected: Record<MascotMood, [string[], string[]]> = {
      idle: [['rdt-mascot__eyes--open', 'rdt-mascot__lid', 'rdt-mascot__mouth--flat'], []],
      happy: [['rdt-mascot__eyes--happy', 'rdt-mascot__mouth--smile'], []],
      surprised: [['rdt-mascot__eyes--wide', 'rdt-mascot__mouth--o'], []],
      alert: [['rdt-mascot__eyes--open', 'rdt-mascot__lid', 'rdt-mascot__mouth--frown'], ['alert']],
      sleep: [['rdt-mascot__eyes--open', 'rdt-mascot__lid', 'rdt-mascot__mouth--flat'], ['zzz']]
    }
    for (const mood of Object.keys(expected) as MascotMood[]) {
      setMood(mood)
      expect(el.dataset.mood).toBe(mood)
      expect(visibleLayers(el).sort()).toEqual([...expected[mood][0]].sort())
      expect(bubble(el)).toEqual(expected[mood][1])
    }
    expect(el.querySelector('.rdt-mascot__lid')?.getAttribute('data-lid')).toBe('closed')
  })

  it('切换形象保留当前情绪，非法形象被忽略', () => {
    const mascot = createMascot({ avatar: 'princess', mood: 'happy' })
    for (const id of ['cat', 'xiaobai', 'prince'] as DevtoolsAvatar[]) {
      mascot.setAvatar(id)
      expect(mascot.el.dataset.avatar).toBe(id)
      expect(mascot.el.dataset.mood).toBe('happy')
      expect(visibleLayers(mascot.el)).toContain('rdt-mascot__eyes--happy')
    }
    mascot.setAvatar('nope' as DevtoolsAvatar)
    expect(mascot.avatar()).toBe('prince')
  })

  it('反应叠加在情绪上，按时长结束后回到当前情绪', () => {
    vi.useFakeTimers()
    const { el, react, reaction } = createMascot()
    react('cheer')
    expect(el.dataset.react).toBe('cheer')
    expect(visibleLayers(el)).toContain('rdt-mascot__eyes--happy')
    expect(bubble(el)).toEqual(['spark'])
    vi.advanceTimersByTime(1000)
    expect(reaction()).toBeNull()
    expect(el.hasAttribute('data-react')).toBe(false)
    expect(visibleLayers(el)).toContain('rdt-mascot__eyes--open')
    expect(bubble(el)).toEqual([])
  })

  it('弱反应不打断强反应：受惊时新请求的留意被忽略，受惊可以打断欢呼', () => {
    vi.useFakeTimers()
    const { el, react } = createMascot()
    react('cheer')
    react('shock')
    expect(el.dataset.react).toBe('shock')
    expect(bubble(el)).toEqual(['alert'])
    react('notice')
    expect(el.dataset.react).toBe('shock')
    vi.advanceTimersByTime(900)
    react('notice')
    expect(el.dataset.react).toBe('notice')
  })

  it('说话时叠上张嘴层做开合，并冒省略号气泡', () => {
    const { el, react } = createMascot()
    react('talk')
    expect(visibleLayers(el)).toEqual(expect.arrayContaining(['rdt-mascot__mouth--flat', 'rdt-mascot__mouth--o']))
    expect(bubble(el)).toEqual(['dots'])
  })

  it('切入笑 / 惊 / 警时弹跳，切到睡觉不弹；mascotOf 能取回实例', () => {
    const mascot = createMascot()
    mascot.setMood('sleep')
    expect(mascot.reaction()).toBeNull()
    mascot.setMood('happy')
    expect(mascot.reaction()).toBe('hop')
    expect(mascotOf(mascot.el)).toBe(mascot)
    mascot.dispose()
  })
})

/** 当前可见的部件名 */
const props = (svg: Element) =>
  [...svg.querySelectorAll('.rdt-mascot__prop')]
    .filter((g) => !g.hasAttribute('hidden'))
    .map((g) => g.getAttribute('class')!.split('--').pop())

describe('每个形象的招牌动作', () => {
  it('王子：剑与剑身闪光常驻，剑光只在挥剑（cheer）时出现；致意冒星光而不是爱心', () => {
    const { el, react } = createMascot({ avatar: 'prince' })
    expect(props(el)).toEqual(['sword', 'glint'])
    react('cheer')
    expect(props(el)).toEqual(['sword', 'glint', 'slash'])
    react('wave')
    expect(props(el)).toEqual(['sword', 'glint'])
    expect(bubble(el)).toEqual(['spark'])
  })

  it('公主：比心时出现手势爱心与两颗爱心，心碎代替感叹号，说话唱歌，常态有单眼眨', () => {
    vi.useFakeTimers()
    const { el, react, setMood } = createMascot({ avatar: 'princess' })
    expect(el.querySelector('.rdt-mascot__wink')?.hasAttribute('hidden')).toBe(false)
    expect(props(el)).toEqual([])
    react('wave')
    expect(props(el)).toEqual(['hands'])
    expect(bubble(el)).toEqual(['hearts'])
    vi.advanceTimersByTime(1000)
    react('shock')
    expect(bubble(el)).toEqual(['heartbreak'])
    expect(el.querySelectorAll('.rdt-mascot__bubble--heartbreak .rdt-mascot__part')).toHaveLength(2)
    vi.advanceTimersByTime(900)
    react('talk')
    expect(bubble(el)).toEqual(['note'])
    vi.advanceTimersByTime(1000)
    setMood('alert')
    expect(bubble(el)).toEqual(['heartbreak'])
  })

  it('肥猫：尾巴常驻，招手时才出现招财爪；欢呼冒小鱼，说话冒爪印', () => {
    vi.useFakeTimers()
    const { el, react } = createMascot({ avatar: 'cat' })
    expect(props(el)).toEqual(['tail'])
    react('wave')
    expect(props(el)).toEqual(['tail', 'paw'])
    vi.advanceTimersByTime(1000)
    react('cheer')
    expect(bubble(el)).toEqual(['fish'])
    vi.advanceTimersByTime(1000)
    react('talk')
    expect(bubble(el)).toEqual(['paw'])
  })

  it('小白：蝴蝶结与铃铛是独立部件，欢呼撒花', () => {
    const { el, react } = createMascot({ avatar: 'xiaobai' })
    expect(props(el)).toEqual(['bow', 'bell'])
    react('cheer')
    expect(bubble(el)).toEqual(['flower'])
    expect(el.querySelectorAll('.rdt-mascot__bubble--flower .rdt-mascot__part')).toHaveLength(2)
  })

  it('每个形象在样式里都有自己的反应动效', async () => {
    const css = await fs.readFile(path.join(stylesDir, 'mascot.less'), 'utf8')
    const expected: Record<DevtoolsAvatar, string[]> = {
      prince: ['rdt-mascot-sword-slash', 'rdt-mascot-sword-salute', 'rdt-mascot-sword-guard', 'rdt-mascot-glint'],
      princess: ['rdt-mascot-twirl', 'rdt-mascot-tilt', 'rdt-mascot-wink'],
      cat: ['rdt-mascot-jiggle', 'rdt-mascot-puff', 'rdt-mascot-tail-flick'],
      xiaobai: ['rdt-mascot-head-tilt', 'rdt-mascot-bow-jump', 'rdt-mascot-jingle']
    }
    for (const [avatar, names] of Object.entries(expected)) {
      const rules = css.split('}').filter((rule) => rule.includes(`[data-avatar='${avatar}']`)).join('}')
      for (const name of names) expect(rules, `${avatar} 缺少 ${name}`).toContain(name)
    }
  })
})

describe('悬浮球与面板品牌标', () => {
  it('悬浮球没有底板：无背景、无边框、无阴影，只保留脚下地影', async () => {
    const css = await fs.readFile(path.join(stylesDir, 'launcher.less'), 'utf8')
    const base = css.match(/\n\.rdt-launcher \{([^}]*)\}/)?.[1] ?? ''
    expect(base).toContain('background: transparent')
    expect(base).toContain('border: 0')
    expect(base).not.toContain('box-shadow')
    expect(base).not.toContain('backdrop-filter')
    expect(css).toMatch(/\.rdt-launcher::before \{[^}]*--rdt-launcher-ground/)
  })

  it('出厂形象跟随 avatar 选项，悬浮球与品牌标一致', () => {
    mountDevtools({ storagePrefix: 'mascot-option', avatar: 'cat' })
    expect(launcherMascot().dataset.avatar).toBe('cat')
    expect(titleMascot().dataset.avatar).toBe('cat')
  })

  it('悬停时笑；打开面板挥手（王子举剑致意冒星光），关闭点头', () => {
    mountDevtools({ storagePrefix: 'mascot-hover' })
    const launcher = q('.rdt-launcher')
    launcher.dispatchEvent(new PointerEvent('pointerenter'))
    expect(launcherMascot().dataset.mood).toBe('happy')
    launcher.dispatchEvent(new PointerEvent('pointerleave'))
    expect(launcherMascot().dataset.mood).toBe('idle')

    click(launcher)
    expect(launcherMascot().dataset.mood).toBe('happy')
    expect(launcherMascot().dataset.react).toBe('wave')
    expect(bubble(launcherMascot())).toEqual(['spark'])
    expect(titleMascot().dataset.react).toBe('wave')
    click(launcher)
    expect(launcherMascot().dataset.mood).toBe('idle')
  })

  it('有新错误：受惊后保持警觉，红色感叹号常驻，优先于悬停', async () => {
    mountDevtools({ storagePrefix: 'mascot-error' })
    q('.rdt-launcher').dispatchEvent(new PointerEvent('pointerenter'))
    console.error('mascot-alert-error')
    await tick(20)
    expect(launcherMascot().dataset.mood).toBe('alert')
    expect(launcherMascot().dataset.react).toBe('shock')
    expect(bubble(launcherMascot())).toEqual(['alert'])
  })

  it('新日志说话、新请求留意、Toast 按语气反应、切换面板点头', async () => {
    window.fetch = vi.fn(async () => ({
      status: 200,
      ok: true,
      statusText: 'OK',
      headers: { get: () => 'application/json', forEach: () => {} },
      clone() {
        return this
      },
      text: async () => '{}'
    })) as never
    const devtools = mountDevtools({ storagePrefix: 'mascot-messages' })
    console.log('mascot-talk')
    await tick(20)
    expect(launcherMascot().dataset.react).toBe('talk')
    expect(bubble(launcherMascot())).toEqual(['dots'])

    await tick(1000)
    await window.fetch('/api/mascot')
    await tick(30)
    expect(launcherMascot().dataset.react).toBe('notice')

    devtools.toast('已保存', 'success')
    expect(launcherMascot().dataset.react).toBe('cheer')
    expect(bubble(launcherMascot())).toEqual(['spark'])

    await tick(1000)
    devtools.open('network')
    await tick(1000)
    devtools.open('console')
    expect(launcherMascot().dataset.react).toBe('nod')
  })

  it('暂停抓包时睡觉，恢复抓包后回到常态', async () => {
    const devtools = mountDevtools({ storagePrefix: 'mascot-sleep' })
    devtools.network.setCapturing(false)
    await tick(20)
    expect(launcherMascot().dataset.mood).toBe('sleep')
    expect(bubble(launcherMascot())).toEqual(['zzz'])
    devtools.network.setCapturing(true)
    await tick(20)
    expect(launcherMascot().dataset.mood).toBe('idle')
  })

  it('45 秒没有操作与消息就打瞌睡，悬停即醒', () => {
    vi.useFakeTimers()
    mountDevtools({ storagePrefix: 'mascot-doze', launcher: { autoTuck: false } })
    vi.advanceTimersByTime(44_000)
    expect(launcherMascot().dataset.mood).toBe('idle')
    vi.advanceTimersByTime(2_000)
    expect(launcherMascot().dataset.mood).toBe('sleep')
    q('.rdt-launcher').dispatchEvent(new PointerEvent('pointerenter'))
    expect(launcherMascot().dataset.mood).toBe('happy')
    q('.rdt-launcher').dispatchEvent(new PointerEvent('pointerleave'))
    expect(launcherMascot().dataset.mood).toBe('idle')
  })

  it('拖拽中惊讶，松手后按当前状态回落', () => {
    mountDevtools({ storagePrefix: 'mascot-drag' })
    const launcher = q('.rdt-launcher')
    const base = { bubbles: true, composed: true, pointerId: 3, button: 0 }
    launcher.dispatchEvent(new PointerEvent('pointerdown', { ...base, clientX: 20, clientY: 20 }))
    shadow().dispatchEvent(new PointerEvent('pointermove', { ...base, clientX: 60, clientY: 60 }))
    expect(launcher.classList.contains('is-dragging')).toBe(true)
    expect(launcherMascot().dataset.mood).toBe('surprised')
    shadow().dispatchEvent(new PointerEvent('pointerup', { ...base, clientX: 60, clientY: 60 }))
    expect(launcherMascot().dataset.mood).toBe('idle')
  })

  it('TitleBar 的 avatar 属性切换品牌标形象，品牌标情绪保持常态', () => {
    mountDevtools({ storagePrefix: 'mascot-title' })
    const bar = mount(TitleBar, { appName: 'App', envLabel: 'local', envLocal: true, avatar: 'princess' }, q<HTMLElement>('.rdt-root'))
    const svg = bar.el.querySelector<SVGSVGElement>('.rdt-brand__mark .rdt-mascot')!
    expect(svg.dataset.avatar).toBe('princess')
    expect(svg.dataset.mood).toBe('idle')
    bar.setProps({ appName: 'App', envLabel: 'local', avatar: 'xiaobai' })
    expect(svg.dataset.avatar).toBe('xiaobai')
    bar.dispose()
  })
})

describe('设置：形象', () => {
  it('设置页列出四个形象并标出当前项；选择后两处同步、持久化，重新挂载保持', () => {
    const devtools = mountDevtools({ storagePrefix: 'mascot-setting' })
    devtools.open('settings')
    const options = () => qa<HTMLButtonElement>('.rdt-avatar-option')
    expect(options().map((b) => b.dataset.avatar)).toEqual(['prince', 'princess', 'cat', 'xiaobai'])
    expect(options().map((b) => b.textContent)).toEqual(['王子', '公主', '肥猫', '小白'])
    expect(q('.rdt-avatar-presets').getAttribute('role')).toBe('radiogroup')
    expect(options()[0].getAttribute('aria-checked')).toBe('true')

    click(options()[3])
    expect(options()[3].getAttribute('aria-checked')).toBe('true')
    expect(options()[0].getAttribute('aria-checked')).toBe('false')
    expect(launcherMascot().dataset.avatar).toBe('xiaobai')
    expect(titleMascot().dataset.avatar).toBe('xiaobai')
    expect(launcherMascot().dataset.react).toBe('cheer')
    expect(savedUi('mascot-setting').avatar).toBe('xiaobai')

    devtools.destroy()
    mountDevtools({ storagePrefix: 'mascot-setting' })
    expect(launcherMascot().dataset.avatar).toBe('xiaobai')
  })

  it('「清除本工具数据」后回到出厂形象；本地记忆里的非法值被忽略', () => {
    localStorage.setItem('mascot-reset:ui', JSON.stringify({ avatar: 'dragon' }))
    const devtools = mountDevtools({ storagePrefix: 'mascot-reset', avatar: 'princess' })
    expect(launcherMascot().dataset.avatar).toBe('princess')
    devtools.open('settings')
    click(qa<HTMLButtonElement>('.rdt-avatar-option')[2])
    expect(launcherMascot().dataset.avatar).toBe('cat')
    const reset = qa<HTMLButtonElement>('.rdt-btn').find((button) => button.textContent?.includes('清除本工具数据'))!
    click(reset)
    click(reset)
    expect(launcherMascot().dataset.avatar).toBe('princess')
    expect(q('.rdt-avatar-option[aria-checked="true"]').dataset.avatar).toBe('princess')
  })
})

describe('像素角色动效降级', () => {
  it('减少动效时关闭呼吸、眨眼、张望、反应与气泡动画', async () => {
    const css = await fs.readFile(path.join(stylesDir, 'mascot.less'), 'utf8')
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toContain('.rdt-mascot *')
    expect(reduced).toContain('animation: none !important')
    expect(reduced).toMatch(/\.rdt-mascot__lid\[data-lid='blink'\]\s*\{\s*opacity: 0;/)
  })
})
