/**
 * 发行包校验：版本一致、tarball 内容白名单、workspace 协议改写、ESM 可直接导入。
 *
 * 运行：pnpm test:pack
 * 产物落在 node_modules/.cache/rdt-pack-check，不进入 git。
 */
import { execFileSync } from 'node:child_process'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const workDir = path.join(repoRoot, 'node_modules', '.cache', 'rdt-pack-check')
const outDir = path.join(workDir, 'tarballs')
const consumerDir = path.join(workDir, 'consumer')

const packages = [
  { dir: 'packages/core', name: '@rinova/devtools' },
  { dir: 'packages/vue', name: '@rinova/devtools-vue' },
  { dir: 'packages/react', name: '@rinova/devtools-react' }
]

const required = ['package.json', 'dist/index.js', 'dist/index.d.ts', 'README.md', 'LICENSE']
const forbidden = [/^(src|test)\//, /^(vite|vitest)\.config\./, /^tsconfig/]

await fs.rm(workDir, { recursive: true, force: true })
await fs.mkdir(outDir, { recursive: true })
await fs.mkdir(consumerDir, { recursive: true })

const manifests = []
for (const pkg of packages) {
  const manifest = JSON.parse(await fs.readFile(path.join(repoRoot, pkg.dir, 'package.json'), 'utf8'))
  manifests.push({ ...pkg, manifest })
}

const version = manifests[0].manifest.version
for (const { name, manifest } of manifests) {
  assert.equal(manifest.version, version, `版本不一致：${name} 为 ${manifest.version}，期望 ${version}`)
  assert.equal(manifest.private, undefined, `${name} 不应标记 private`)
  assert.ok(manifest.files?.includes('dist'), `${name} 的 files 必须包含 dist`)
}

const results = []
for (const pkg of manifests) {
  const raw = execFileSync('pnpm', ['pack', '--json', '--pack-destination', outDir], {
    cwd: path.join(repoRoot, pkg.dir),
    shell: process.platform === 'win32',
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024
  })
  const start = raw.indexOf('{')
  assert.ok(start >= 0, `${pkg.name} pack 没有返回 JSON`)
  const packed = JSON.parse(raw.slice(start))
  const entries = packed.files.map((file) => file.path)

  for (const entry of required) {
    assert.ok(entries.includes(entry), `${pkg.name} tarball 缺少 ${entry}`)
  }
  for (const entry of entries) {
    for (const pattern of forbidden) {
      assert.ok(!pattern.test(entry), `${pkg.name} tarball 不应包含 ${entry}`)
    }
  }

  const tarball = path.isAbsolute(packed.filename)
    ? packed.filename
    : path.join(outDir, packed.filename)
  const stat = await fs.stat(tarball)
  results.push({ name: pkg.name, filename: path.basename(tarball), entries: entries.length, bytes: stat.size })

  // 解包到 consumer/node_modules，模拟真实安装后的目录结构
  const target = path.join(consumerDir, 'node_modules', ...pkg.name.split('/'))
  await fs.mkdir(target, { recursive: true })
  execFileSync('tar', ['-xzf', path.relative(target, tarball).replaceAll('\\', '/'), '--strip-components=1'], {
    cwd: target
  })
}

// workspace:^ 必须被改写成真实版本范围，否则发布后装不上
for (const pkg of manifests.slice(1)) {
  const installed = JSON.parse(
    await fs.readFile(
      path.join(consumerDir, 'node_modules', ...pkg.name.split('/'), 'package.json'),
      'utf8'
    )
  )
  const coreRange = installed.dependencies?.['@rinova/devtools']
  assert.ok(coreRange, `${pkg.name} 缺少 @rinova/devtools 依赖`)
  assert.ok(!coreRange.startsWith('workspace:'), `${pkg.name} 的 workspace: 协议没有被改写：${coreRange}`)
  assert.equal(coreRange, `^${version}`, `${pkg.name} 依赖范围应为 ^${version}，实际 ${coreRange}`)
}

// 适配器产物不能把内核打进来；内核产物不能引用任何框架
for (const pkg of manifests.slice(1)) {
  const bundle = await fs.readFile(
    path.join(consumerDir, 'node_modules', ...pkg.name.split('/'), 'dist', 'index.js'),
    'utf8'
  )
  assert.ok(!bundle.includes('rdt-launcher'), `${pkg.name} 把内核打包进了产物`)
  assert.ok(bundle.includes('@rinova/devtools'), `${pkg.name} 产物应保留对 @rinova/devtools 的外部引用`)
}

// 真实导入一遍内核包（不使用源码别名）
const script = `
  const m = await import('@rinova/devtools')
  if (typeof m.createDevtools !== 'function') throw new Error('createDevtools 未导出')
  if (!m.VERSION) throw new Error('VERSION 未导出')
  const instance = m.createDevtools({ appName: 'pack-check', enabled: false })
  if (instance.mounted) throw new Error('enabled:false 不应挂载')
  console.log('import-ok', m.VERSION)
`
const smoke = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
  cwd: consumerDir,
  encoding: 'utf8'
})
assert.match(smoke, new RegExp(`import-ok ${version.replace(/\./g, '\\.')}`))

// 构建目标必须锁在 Chromium 111（项目只支持 Chrome / Edge 内核）
for (const config of ['packages/core/vite.config.ts', 'packages/vue/vite.config.ts', 'packages/react/vite.config.ts']) {
  const source = await fs.readFile(path.join(repoRoot, config), 'utf8')
  assert.ok(source.includes("target: 'chrome111'"), `${config} 的 build.target 应为 chrome111`)
}

// 类型消费者：bundler 与 node16 两种解析都要通过
const typeConsumer = consumerDir
await fs.writeFile(
  path.join(typeConsumer, 'package.json'),
  JSON.stringify({ name: 'rdt-type-consumer', private: true, type: 'module' }, null, 2)
)
await fs.writeFile(
  path.join(typeConsumer, 'index.ts'),
  `import { createDevtools, type ConfigField, type DevtoolsPlugin } from '@rinova/devtools'

const fields: ConfigField[] = [
  { key: 'gateway', type: 'text', label: '网关', defaultValue: 'local' },
  { key: 'token', type: 'text', label: 'TOKEN', persist: false }
]

const instance = createDevtools({
  appName: 'type-consumer',
  enabled: false,
  config: fields,
  shortcut: 'alt+shift+d',
  styleNonce: 'nonce-1'
})

const plugin: DevtoolsPlugin = {
  id: 'probe',
  title: 'Probe',
  render(container, ctx) {
    ctx.setValue('gateway', 'changed')
    container.textContent = ctx.getValue('gateway', '')
  }
}

instance.registerPlugin(plugin)
const gateway: string = instance.getValue('gateway', '')
console.log(gateway)
`
)
const baseCompiler = {
  target: 'ES2022',
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  lib: ['ES2022', 'DOM', 'DOM.Iterable']
}
await fs.writeFile(
  path.join(typeConsumer, 'tsconfig.bundler.json'),
  JSON.stringify(
    {
      compilerOptions: { ...baseCompiler, module: 'ESNext', moduleResolution: 'bundler' },
      include: ['index.ts']
    },
    null,
    2
  )
)
await fs.writeFile(
  path.join(typeConsumer, 'tsconfig.node16.json'),
  JSON.stringify(
    {
      compilerOptions: { ...baseCompiler, module: 'Node16', moduleResolution: 'Node16' },
      include: ['index.ts']
    },
    null,
    2
  )
)
const tscBin = path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc')
for (const config of ['tsconfig.bundler.json', 'tsconfig.node16.json']) {
  execFileSync(process.execPath, [tscBin, '-p', config], { cwd: typeConsumer, stdio: 'pipe' })
}

console.log(`PASS 三个包版本一致：${version}`)
for (const result of results) {
  console.log(
    `  ${result.name}  ${(result.bytes / 1024).toFixed(1)} KB  ${result.entries} 个文件  ${result.filename}`
  )
}
console.log(`PASS tarball 内容白名单与 workspace 协议改写`)
console.log(`PASS ESM 导入：${smoke.trim()}`)
console.log(`PASS 类型消费者：moduleResolution=bundler 与 node16 均通过`)
console.log(`PASS 构建目标：core / vue / react 均为 chrome111`)
