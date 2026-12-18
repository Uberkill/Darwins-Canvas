#!/usr/bin/env node
/**
 * Enforces the flake quarantine ledger (see docs/QUALITY.md).
 *
 * A quarantined test carries `@quarantined` in its title - Playwright's
 * grepInvert keeps it out of the gate - plus one metadata comment above it:
 *
 *   // @quarantine owner:name since:2026-12-19 expires:2027-01-02 reason:...
 *
 * This check fails when the metadata is missing or the entry has expired, so
 * a quarantine is a dated promise, not a place tests go to die.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const e2eDir = fileURLToPath(new URL('../e2e/', import.meta.url))
const today = new Date().toISOString().slice(0, 10)
const META = /@quarantine\s+owner:(\S+)\s+since:(\d{4}-\d{2}-\d{2})\s+expires:(\d{4}-\d{2}-\d{2})\s+reason:(.+)/

const errors = []
const entries = []

for (const file of readdirSync(e2eDir).filter((name) => name.endsWith('.spec.ts'))) {
  const lines = readFileSync(join(e2eDir, file), 'utf8').split(/\r?\n/)
  lines.forEach((line, index) => {
    if (!line.includes('@quarantined') || line.trimStart().startsWith('//')) return

    const title = line.trim()
    const meta = lines
      .slice(Math.max(0, index - 3), index)
      .map((above) => above.match(META))
      .find(Boolean)

    if (!meta) {
      errors.push(`${file}:${index + 1} is quarantined without metadata: ${title}`)
      return
    }

    const [, owner, since, expires, reason] = meta
    entries.push({ file, line: index + 1, owner, since, expires, reason: reason.trim() })
    if (expires < today) {
      errors.push(`${file}:${index + 1} quarantine expired on ${expires} (owner ${owner}): ${reason.trim()}`)
    }
  })
}

if (entries.length > 0) {
  console.log('Quarantined tests:')
  for (const entry of entries) {
    console.log(`  ${entry.file}:${entry.line} owner:${entry.owner} since:${entry.since} expires:${entry.expires} - ${entry.reason}`)
  }
} else {
  console.log('Quarantine empty.')
}

if (errors.length > 0) {
  for (const error of errors) console.error(error)
  process.exit(1)
}
