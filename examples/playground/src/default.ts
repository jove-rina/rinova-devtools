import { createDevtools } from '@rinova/devtools'

const devtools = createDevtools()
devtools.mount()

const on = (id: string, fn: () => void | Promise<unknown>) =>
  document.getElementById(id)!.addEventListener('click', () => void fn())

const call = (url: string, init?: RequestInit) => fetch(url, init).then((r) => r.json().catch(() => null))

on('open', () => devtools.open())
on('get', () => call('/api/users'))
on('post', () =>
  call('/api/quotes', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ customer: '远洋建设', amount: 386000 })
  })
)
on('slow', () => call('/api/slow'))
on('error', () => call('/api/error'))
on('log', () => console.log('普通日志', { at: Date.now() }))
on('warn', () => console.warn('警告日志', [1, 2, 3]))
on('err', () => console.error('错误日志', new Error('demo error')))
on('store', () => localStorage.setItem('demo-local', `value-${Date.now()}`))
on('session', () => sessionStorage.setItem('demo-session', `value-${Date.now()}`))
on('cookie', () => {
  document.cookie = `demo-cookie=${Date.now()}; path=/`
})
