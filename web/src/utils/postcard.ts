import type { WorldState } from '../types'
import { DAY_NIGHT_CYCLE_DURATION } from '../constants'
import { digestWorld, type BiodiversityGrade } from './worldDigest'

/**
 * postcard.ts - renders the terrarium into a shareable PNG with a caption.
 *
 * The caption is a pure function so it can be tested without a canvas.
 */
export interface PostcardCaption {
  title: string
  subtitle: string
  stats: string
  grade: string
  /** Latest chronicle chapter, when the caller has one to caption. */
  chapter?: string
}

export function getPostcardCaption(world: WorldState, saveName: string, chapter?: string): PostcardCaption {
  const digest = digestWorld(world.creatures)
  const day = Math.floor(world.totalTime / DAY_NIGHT_CYCLE_DURATION) + 1
  const minutes = Math.floor(world.totalTime / 60)

  return {
    title: saveName,
    subtitle: `Day ${day} - ${minutes} min of evolution`,
    stats: `H ${digest.herbivores}  C ${digest.carnivores}  O ${digest.omnivores}  -  Gen ${digest.maxGeneration}`,
    grade: `Biodiversity ${digest.grade}`,
    chapter,
  }
}

export function gradeColor(grade: BiodiversityGrade): string {
  switch (grade) {
    case 'S': return '#FFC837'
    case 'A': return '#00D8A1'
    case 'B': return '#36C5F0'
    case 'C': return '#FF6B9E'
    default: return '#E05555'
  }
}

const BG = '#4A3B32'
const FG = '#FFF6E5'

/** Composites the live canvas plus a caption strip into a new canvas. */
export function drawPostcard(
  source: HTMLCanvasElement,
  world: WorldState,
  saveName: string,
  chapter?: string,
): HTMLCanvasElement {
  const caption = getPostcardCaption(world, saveName, chapter)
  const out = document.createElement('canvas')
  out.width = source.width
  out.height = source.height
  const ctx = out.getContext('2d')
  if (!ctx) return out

  ctx.drawImage(source, 0, 0)

  // A saga caption needs a second line of room.
  const barHeight = Math.max(chapter ? 104 : 80, Math.round(source.height * 0.13))
  const top = source.height - barHeight
  ctx.fillStyle = BG
  ctx.fillRect(0, top, source.width, barHeight)

  const stripe = Math.max(4, Math.round(barHeight * 0.035))
  ctx.fillStyle = '#FFC837'
  ctx.fillRect(0, top, source.width, stripe)

  const pad = Math.round(barHeight * 0.16)
  const titleSize = Math.round(barHeight * 0.26)
  const bodySize = Math.round(barHeight * 0.17)

  ctx.textBaseline = 'top'
  ctx.fillStyle = FG
  ctx.font = `900 ${titleSize}px Nunito, sans-serif`
  ctx.fillText(caption.title, pad, top + stripe + pad)

  ctx.fillStyle = '#D9CBBF'
  ctx.font = `700 ${bodySize}px Nunito, sans-serif`
  ctx.fillText(caption.subtitle, pad, top + stripe + pad + titleSize * 1.35)

  ctx.fillStyle = FG
  ctx.font = `800 ${bodySize}px Nunito, sans-serif`
  ctx.textAlign = 'right'
  ctx.fillText(caption.stats, source.width - pad, top + stripe + pad + bodySize * 0.4)

  const grade = caption.grade.slice(-1) as BiodiversityGrade
  ctx.fillStyle = gradeColor(grade)
  ctx.font = `900 ${titleSize * 0.8}px Nunito, sans-serif`
  ctx.fillText(caption.grade.toUpperCase(), source.width - pad, top + stripe + pad + titleSize * 1.1)

  if (caption.chapter) {
    ctx.fillStyle = '#FFC837'
    ctx.font = `700 ${bodySize}px Nunito, sans-serif`
    ctx.textAlign = 'left'
    ctx.fillText(caption.chapter, pad, top + barHeight - pad - bodySize)
  }

  return out
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Uses the native share sheet when it accepts files, otherwise downloads. */
export async function shareOrDownloadPostcard(
  blob: Blob,
  filename: string,
  title: string,
): Promise<void> {
  const file = new File([blob], filename, { type: 'image/png' })
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean }

  if (typeof navigator.share === 'function' && nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return
    } catch (err) {
      // The user cancelled the share sheet; do not surprise them with a download.
      if (err instanceof DOMException && err.name === 'AbortError') return
    }
  }

  downloadBlob(blob, filename)
}
