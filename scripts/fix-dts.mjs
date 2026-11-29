/**
 * 给 dist 下的 .d.ts 相对导入补上 .js 扩展名。
 * tsc 生成的声明文件保留源码里的无扩展名写法，Node16/NodeNext 消费者会报 TS2835；
 * 运行时 bundle 不受影响，这里只修声明文件。
 *
 * 用法：node scripts/fix-dts.mjs packages/core/dist
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'

const dir = path.resolve(process.argv[2] ?? 'dist')

async function walk(current) {
  const entries = await fs.readdir(current, { withFileTypes: true })
  for (const entry of entries) {
    const full = path.join(current, entry.name)
    if (entry.isDirectory()) await walk(full)
    else if (entry.name.endsWith('.d.ts')) await rewrite(full)
  }
}

function withExtension(specifier) {
  if (!specifier.startsWith('.')) return specifier
  if (/\.(js|mjs|cjs|json|css|less)$/.test(specifier)) return specifier
  return `${specifier}.js`
}

async function rewrite(file) {
  const source = await fs.readFile(file, 'utf8')
  const next = source
    .replace(/(from\s+['"])(\.[^'"]*)(['"])/g, (_match, before, specifier, after) => `${before}${withExtension(specifier)}${after}`)
    .replace(/(import\(\s*['"])(\.[^'"]*)(['"]\s*\))/g, (_match, before, specifier, after) => `${before}${withExtension(specifier)}${after}`)
  if (next !== source) await fs.writeFile(file, next)
}

await walk(dir)
console.log(`PASS d.ts 相对导入已补 .js：${path.relative(process.cwd(), dir)}`)
