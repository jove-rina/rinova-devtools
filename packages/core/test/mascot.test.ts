import { promises as fs } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMascot, Mascot, MASCOT_AVATARS, MASCOT_MOODS, MASCOT_REACTIONS, mascotOf, type MascotMood } from '../src/ui/mascot'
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
  vi.restoreAllMocks()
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
  it('五个形象都是 16×16 原画（部件颜色齐全），默认 BOT 常态：睁眼、无嘴、眨眼层待命、无气泡', () => {
    for (const art of Object.values(AVATAR_ART)) {
      expect(art.rows).toHaveLength(16)
      for (const row of art.rows) expect(row).toHaveLength(16)
      const pixels = [art.rows, ...Object.values(art.props ?? {}).map((prop) => prop.rows)].flat().join('').replace(/\./g, '')
      for (const c of pixels) expect(art.palette[c], `${art.id} 缺少颜色 ${c}`).toBeTruthy()
    }
    const { el, mood, avatar } = createMascot()
    expect(el.getAttribute('viewBox')).toBe('0 0 16 16')
    expect(el.getAttribute('shape-rendering')).toBe('crispEdges')
    expect(avatar()).toBe('bot')
    expect(el.dataset.avatar).toBe('bot')
    expect(mood()).toBe('idle')
    expect(visibleLayers(el).sort()).toEqual(['rdt-mascot__eyes--open', 'rdt-mascot__lid'].sort())
    expect(el.querySelector('.rdt-mascot__lid')?.getAttribute('data-lid')).toBe('blink')
    expect(bubble(el)).toEqual([])
  })

  it('每种情绪只显示对应的眼睛、嘴和气泡', () => {
    const { el, setMood } = createMascot({ avatar: 'prince' })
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
    for (const id of ['cat', 'faye', 'prince'] as DevtoolsAvatar[]) {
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
    expect(bubble(el)).toEqual(['diamond'])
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

  it('说话时叠上张嘴层做开合，并冒对应气泡', () => {
    const { el, react } = createMascot({ avatar: 'prince' })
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

  it('Faye：耳机灯常驻；打开面板笑眼微笑带星芒，成功甩发冒菱形星芒，说话只听不张嘴冒均衡器，新请求扫描线', () => {
    vi.useFakeTimers()
    const { el, react } = createMascot({ avatar: 'faye' })
    expect(props(el)).toEqual(['glow'])
    react('wave')
    expect(props(el)).toEqual(['glow', 'twinkle'])
    expect(visibleLayers(el)).toEqual(expect.arrayContaining(['rdt-mascot__eyes--happy', 'rdt-mascot__mouth--smile']))
    expect(el.querySelector('.rdt-mascot__wink')?.hasAttribute('hidden')).toBe(true)
    const paths = (selector: string) => el.querySelector(`${selector} path`)!.getAttribute('d')!
    expect(paths('.rdt-mascot__eyes--happy'), '笑眼是向上的弧（两脚低、中间高）').toBe('M4 7h1v1h-1zM5 6h1v1h-1zM6 7h1v1h-1zM11 7h1v1h-1zM10 6h1v1h-1zM9 7h1v1h-1z')
    expect(paths('.rdt-mascot__mouth--smile'), '嘴角上扬（两端高、中间低）').toBe('M6 9h1v1h-1zM7 10h1v1h-1zM8 10h1v1h-1zM9 9h1v1h-1z')
    expect(bubble(el)).toEqual([])
    vi.advanceTimersByTime(1000)
    react('cheer')
    expect(props(el)).toEqual(['glow', 'swish'])
    expect(bubble(el)).toEqual(['diamond'])
    vi.advanceTimersByTime(1000)
    react('talk')
    expect(visibleLayers(el)).not.toContain('rdt-mascot__mouth--o')
    expect(bubble(el)).toEqual(['eq'])
    expect(el.querySelectorAll('.rdt-mascot__bubble--eq .rdt-mascot__part')).toHaveLength(4)
    vi.advanceTimersByTime(1000)
    react('notice')
    expect(props(el)).toEqual(['glow', 'scan'])
    expect(el.querySelector('.rdt-mascot__gaze .rdt-mascot__prop--scan')).not.toBeNull()
    expect(bubble(el)).toEqual([])
  })

  it('Faye：受惊保持镇定——不撇嘴，只有「!」与故障闪烁；警觉时同样平嘴', () => {
    vi.useFakeTimers()
    const { el, react, setMood } = createMascot({ avatar: 'faye' })
    react('shock')
    expect(bubble(el)).toEqual(['alert'])
    vi.advanceTimersByTime(900)
    setMood('alert')
    vi.advanceTimersByTime(320)
    const frown = el.querySelector('.rdt-mascot__mouth--frown')!
    expect(frown.hasAttribute('hidden')).toBe(false)
    expect(frown.querySelector('path')?.getAttribute('d')).toBe('M7 9h1v1h-1zM8 9h1v1h-1z')
  })

  it('Faye：常态隔几秒随机上演小把戏，有反应或离开常态时不演', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { el, react, dispose } = createMascot({ avatar: 'faye' })
    expect(el.hasAttribute('data-trick')).toBe(false)
    vi.advanceTimersByTime(4000)
    expect(el.dataset.trick).toBe('flip')
    expect(props(el)).toEqual(['glow', 'swish'])
    vi.advanceTimersByTime(1400)
    expect(el.hasAttribute('data-trick')).toBe(false)
    expect(props(el)).toEqual(['glow'])
    vi.advanceTimersByTime(4000)
    expect(el.dataset.trick).toBe('flip')
    react('nod')
    expect(el.hasAttribute('data-trick')).toBe(false)
    dispose()
    vi.advanceTimersByTime(20_000)
    expect(el.hasAttribute('data-trick')).toBe(false)
  })

  it('Faye：眼睛只左右跟随鼠标（侧目），平移 1 格；销毁后不再跟随', async () => {
    const { el, dispose } = createMascot({ avatar: 'faye' })
    document.body.appendChild(el)
    el.getBoundingClientRect = () => ({ left: 100, top: 100, width: 32, height: 32, right: 132, bottom: 132, x: 100, y: 100, toJSON() {} })
    const gaze = el.querySelector('.rdt-mascot__gaze')!
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 400, clientY: 20 }))
    await tick(40)
    expect(gaze.getAttribute('transform')).toBe('translate(1 0)')
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 110, clientY: 120 }))
    await tick(40)
    expect(gaze.getAttribute('transform')).toBe('translate(0 0)')
    dispose()
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: 400 }))
    await tick(40)
    expect(gaze.getAttribute('transform')).toBe('translate(0 0)')
    el.remove()
  })

  it('每个形象在样式里都有自己的反应动效', async () => {
    const css = await fs.readFile(path.join(stylesDir, 'mascot.less'), 'utf8')
    const expected: Record<DevtoolsAvatar, string[]> = {
      bot: ['rdt-mascot-bot-hover', 'rdt-mascot-bot-thruster', 'rdt-mascot-bot-wave', 'rdt-mascot-bot-cheer', 'rdt-mascot-bot-alert', 'rdt-mascot-bot-scan'],
      faye: ['rdt-mascot-faye-poise', 'rdt-mascot-faye-greet', 'rdt-mascot-faye-wink', 'rdt-mascot-faye-flip', 'rdt-mascot-faye-turn', 'rdt-mascot-faye-glitch', 'rdt-mascot-faye-tune', 'rdt-mascot-faye-sigh', 'rdt-mascot-faye-materialize', 'rdt-mascot-faye-sweep', 'rdt-mascot-faye-assemble'],
      prince: ['rdt-mascot-sword-slash', 'rdt-mascot-sword-salute', 'rdt-mascot-sword-guard', 'rdt-mascot-glint'],
      princess: ['rdt-mascot-twirl', 'rdt-mascot-tilt', 'rdt-mascot-wink'],
      cat: ['rdt-mascot-jiggle', 'rdt-mascot-puff', 'rdt-mascot-tail-flick']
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

  it('悬停时笑；打开面板挥手（默认 BOT 冒星光），关闭点头', () => {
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
    expect(bubble(launcherMascot())).toEqual(['eq'])

    await tick(1000)
    await window.fetch('/api/mascot')
    await tick(30)
    expect(launcherMascot().dataset.react).toBe('notice')

    devtools.toast('已保存', 'success')
    expect(launcherMascot().dataset.react).toBe('cheer')
    expect(bubble(launcherMascot())).toEqual(['diamond'])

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
    bar.setProps({ appName: 'App', envLabel: 'local', avatar: 'faye' })
    expect(svg.dataset.avatar).toBe('faye')
    bar.dispose()
  })
})

describe('设置：形象', () => {
  it('设置页列出五个形象并标出当前项；选择后两处同步、持久化，重新挂载保持', () => {
    const devtools = mountDevtools({ storagePrefix: 'mascot-setting' })
    devtools.open('settings')
    const options = () => qa<HTMLButtonElement>('.rdt-avatar-option')
    expect(options().map((b) => b.dataset.avatar)).toEqual(['bot', 'faye', 'prince', 'princess', 'cat'])
    expect(options().map((b) => b.textContent)).toEqual(['悬浮探针', 'Faye', '王子', '公主', '肥猫'])
    expect(q('.rdt-avatar-presets').getAttribute('role')).toBe('radiogroup')
    expect(options()[0].getAttribute('aria-checked')).toBe('true')

    click(options()[4])
    expect(options()[4].getAttribute('aria-checked')).toBe('true')
    expect(options()[0].getAttribute('aria-checked')).toBe('false')
    expect(launcherMascot().dataset.avatar).toBe('cat')
    expect(titleMascot().dataset.avatar).toBe('cat')
    expect(launcherMascot().dataset.react).toBe('cheer')
    expect(savedUi('mascot-setting').avatar).toBe('cat')

    devtools.destroy()
    mountDevtools({ storagePrefix: 'mascot-setting' })
    expect(launcherMascot().dataset.avatar).toBe('cat')
  })

  it('「清除本工具数据」后回到出厂形象；本地记忆里的非法值被忽略', () => {
    localStorage.setItem('mascot-reset:ui', JSON.stringify({ avatar: 'dragon' }))
    const devtools = mountDevtools({ storagePrefix: 'mascot-reset', avatar: 'princess' })
    expect(launcherMascot().dataset.avatar).toBe('princess')
    devtools.open('settings')
    click(qa<HTMLButtonElement>('.rdt-avatar-option')[4])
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

describe('Faye 发色与入场', () => {
  it('发色令牌声明在基线 .rdt-root 上、由 --rdt-accent 派生；主题块只改强调色，所以切换主题或深浅时发色跟着变', async () => {
    const tokens = await fs.readFile(path.join(stylesDir, 'tokens.less'), 'utf8')
    expect(tokens).toMatch(/--rdt-mascot-hair: var\(--rdt-accent\);/)
    expect(tokens).toMatch(/--rdt-mascot-hair-hi: color-mix\(in srgb, var\(--rdt-mascot-hair\) 62%/)
    expect(tokens.match(/--rdt-mascot-hair:/g)).toHaveLength(1)
    const css = await fs.readFile(path.join(stylesDir, 'mascot.less'), 'utf8')
    expect(css).toMatch(/\.rdt-mascot__px--hair \{\s*fill: var\(--rdt-mascot-hair\);/)
    expect(css).toMatch(/\.rdt-mascot__px--hair-hi \{\s*fill: var\(--rdt-mascot-hair-hi\);/)
    expect(css).toMatch(/\.rdt-mascot__px--hair-lo \{\s*fill: var\(--rdt-mascot-hair-lo\);/)
  })

  it('Faye 的头发像素用发色令牌类，不写死颜色', () => {
    const { el } = createMascot({ avatar: 'faye' })
    const hair = [...el.querySelectorAll('.rdt-mascot__base path')].filter((p) => p.getAttribute('class')?.includes('hair'))
    expect(hair.map((p) => p.getAttribute('class')).sort()).toEqual(
      expect.arrayContaining(['rdt-mascot__px--hair', 'rdt-mascot__px--hair-hi', 'rdt-mascot__px--hair-lo'])
    )
    for (const p of hair) expect(p.hasAttribute('fill')).toBe(false)
  })

  it('入场：声明了入场的 BOT 与 Faye 播放 enter，粒子 8 颗，约 1.25 秒后回到常态；其他形象 enter() 不动', () => {
    vi.useFakeTimers()
    const bot = createMascot({ avatar: 'bot' })
    bot.enter()
    expect(bot.el.dataset.react).toBe('enter')
    expect(bot.el.querySelectorAll('.rdt-mascot__fx .rdt-mascot__mote')).toHaveLength(8)
    vi.advanceTimersByTime(1250)
    expect(bot.el.hasAttribute('data-react')).toBe(false)

    const faye = createMascot({ avatar: 'faye' })
    faye.enter()
    expect(faye.el.dataset.react).toBe('enter')
    expect(faye.el.querySelectorAll('.rdt-mascot__fx .rdt-mascot__mote')).toHaveLength(8)
    expect(bubble(faye.el)).toEqual([])
    vi.advanceTimersByTime(1250)
    expect(faye.el.hasAttribute('data-react')).toBe(false)
    const prince = createMascot({ avatar: 'prince' })
    prince.enter()
    expect(prince.el.hasAttribute('data-react')).toBe(false)
  })
})

describe('BOT 默认形象与主题 LED 联动', () => {
  it('BOT 像素 LED 使用 rdt-mascot__px--led 令牌类，推进器常驻、notice 触发全息扫描条、wave/cheer/talk 气泡符合规范', () => {
    vi.useFakeTimers()
    const { el, react, setMood } = createMascot({ avatar: 'bot' })
    expect(el.querySelectorAll('.rdt-mascot__px--led').length).toBeGreaterThan(0)
    expect(props(el)).toEqual(['thruster'])
    react('notice')
    expect(props(el)).toEqual(['thruster', 'scan'])
    expect(el.querySelector('.rdt-mascot__gaze .rdt-mascot__prop--scan')).not.toBeNull()
    expect(bubble(el)).toEqual([])
    vi.advanceTimersByTime(560)
    react('wave')
    expect(bubble(el)).toEqual(['spark'])
    vi.advanceTimersByTime(1000)
    react('cheer')
    expect(bubble(el)).toEqual(['diamond'])
    vi.advanceTimersByTime(1000)
    react('talk')
    expect(bubble(el)).toEqual(['eq'])
    vi.advanceTimersByTime(1000)
    setMood('sleep')
    expect(bubble(el)).toEqual(['zzz'])
  })
})

describe('Mascot 独立内置组件', () => {
  it('导出全量形象、情绪与反应常量列表，支持挂载时立即播放 initial reaction', () => {
    expect(MASCOT_AVATARS).toEqual(['bot', 'faye', 'prince', 'princess', 'cat'])
    expect(MASCOT_MOODS).toEqual(['idle', 'happy', 'surprised', 'alert', 'sleep'])
    expect(MASCOT_REACTIONS).toEqual(['hop', 'nod', 'notice', 'talk', 'wave', 'cheer', 'shock', 'enter'])

    const waveHandle = mount(Mascot, { avatar: 'bot', reaction: 'wave' })
    expect(mascotOf(waveHandle.el)?.reaction()).toBe('wave')
    waveHandle.dispose()
  })

  it('支持 mount(Mascot, ...) 挂载、切换形象与情绪、地影开关与交互点击', () => {
    const clicked: number[] = []
    const handle = mount(Mascot, {
      avatar: 'faye',
      mood: 'idle',
      size: 64,
      shadow: true,
      active: true,
      interactive: true,
      onClick: () => clicked.push(1)
    })
    document.body.append(handle.el)

    expect(handle.el.classList.contains('rdt-mascot-host')).toBe(true)
    expect(handle.el.style.getPropertyValue('--rdt-mascot-size')).toBe('64px')
    expect(handle.el.dataset.active).toBe('true')
    expect(handle.el.getAttribute('role')).toBe('button')
    expect(handle.el.querySelector('.rdt-mascot-host__ground')?.hasAttribute('hidden')).toBe(false)

    const inst = mascotOf(handle.el)
    expect(inst?.avatar()).toBe('faye')
    handle.el.click()
    expect(clicked).toHaveLength(1)
    expect(inst?.reaction()).toBe('cheer')

    handle.setProps({ avatar: 'cat', mood: 'happy', shadow: false, active: false })
    expect(inst?.avatar()).toBe('cat')
    expect(inst?.mood()).toBe('happy')
    expect(handle.el.querySelector('.rdt-mascot-host__ground')?.hasAttribute('hidden')).toBe(true)
    expect(handle.el.dataset.active).toBeUndefined()

    handle.dispose()
    handle.el.remove()
  })
})
