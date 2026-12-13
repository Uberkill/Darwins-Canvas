#!/usr/bin/env node
/**
 * check-docs.mjs - keeps the documentation self-consistent:
 *   1. every relative Markdown link resolves,
 *   2. every document in docs/ is named in docs/README.md (the map stays complete).
 *
 * Run with `npm run docs:check`. External http(s) links are not fetched here.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

function markdownFiles(directory) {
  if (!existsSync(directory)) return []
  const files = []
  for (const name of readdirSync(directory)) {
    const path = join(directory, name)
    if (statSync(path).isDirectory()) files.push(...markdownFiles(path))
    else if (name.endsWith('.md')) files.push(path)
  }
  return files
}

const files = [...markdownFiles(join(root, 'docs')), join(root, 'README.md'), join(root, 'CHANGELOG.md')]
  .filter((file) => existsSync(file))

const problems = []
const linkPattern = /\]\(([^)\s]+)\)/g

for (const file of files) {
  const text = readFileSync(file, 'utf8')
  const lines = text.split('\n')
  lines.forEach((line, index) => {
    for (const match of line.matchAll(linkPattern)) {
      const target = match[1]
      if (/^(https?:|mailto:|#)/.test(target)) continue
      const path = target.split('#')[0]
      if (!path) continue
      if (!existsSync(resolve(dirname(file), path))) {
        problems.push(`${relative(root, file)}:${index + 1} broken link -> ${target}`)
      }
    }
  })
}

const mapPath = join(root, 'docs', 'README.md')
const map = existsSync(mapPath) ? readFileSync(mapPath, 'utf8') : ''
for (const file of markdownFiles(join(root, 'docs'))) {
  const name = relative(join(root, 'docs'), file)
  if (name === 'README.md') continue
  // The map covers the ADR folder as a whole; individual ADRs are not listed.
  if (name.startsWith('decisions')) continue
  if (!map.includes(name.split('\\').join('/')) && !map.includes(name.replace(/\\/g, '/'))) {
    problems.push(`docs/${name} is not listed in docs/README.md`)
  }
}

if (problems.length > 0) {
  console.error(`docs check failed:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`)
  process.exit(1)
}
console.log(`docs check ok (${files.length} files)`)
