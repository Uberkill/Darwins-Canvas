import type { CreatureSize, DietType, MovementType } from '../types'

/**
 * creatureCard.ts - renders a Darwinpedia entry as a shareable PNG card.
 *
 * The creature image is passed in (the modal already displays it), so this is
 * a pure canvas composition: frame, title, portrait, traits and epitaph.
 */
export interface CreatureCardData {
  name: string
  diet: DietType
  movement: MovementType
  size: CreatureSize
  kills: number
  foodEaten: number
  age: number
  insight?: string
  epitaph?: string
}

export const CARD_WIDTH = 600
export const CARD_HEIGHT = 800

const BG = '#FFF6E5'
const INK = '#4A3B32'
const MUTED = '#7A6759'
const ACCENT = '#FFC837'
const PANEL = '#FFFFFF'

export interface CreatureCardLines {
  traits: string
  stats: string
  footer: string
}

export function getCreatureCardLines(data: CreatureCardData): CreatureCardLines {
  return {
    traits: `${data.size} ${data.movement} ${data.diet}`,
    stats: `Kills ${data.kills}  -  Food ${data.foodEaten}  -  Age ${Math.round(data.age)}s`,
    footer: "Darwin's Canvas - a living ecosystem",
  }
}

/** Draws one card into a new canvas. Caller exports it with canvasToBlob. */
export function drawCreatureCard(image: HTMLImageElement, data: CreatureCardData): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = CARD_WIDTH
  out.height = CARD_HEIGHT
  const ctx = out.getContext('2d')
  if (!ctx) return out

  const lines = getCreatureCardLines(data)

  ctx.fillStyle = BG
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  ctx.strokeStyle = INK
  ctx.lineWidth = 16
  ctx.strokeRect(8, 8, CARD_WIDTH - 16, CARD_HEIGHT - 16)

  // Header banner.
  ctx.fillStyle = ACCENT
  ctx.fillRect(8, 8, CARD_WIDTH - 16, 130)
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'
  ctx.fillStyle = INK
  ctx.font = '900 20px Nunito, sans-serif'
  ctx.fillText('DARWINPEDIA', 40, 34)
  ctx.font = '900 42px Nunito, sans-serif'
  ctx.fillText(truncate(data.name, 18), 40, 66)

  // Portrait panel, scaled to fit without stretching the drawing.
  const panelX = 48
  const panelY = 180
  const panelW = CARD_WIDTH - 96
  const panelH = 360
  ctx.fillStyle = PANEL
  ctx.fillRect(panelX, panelY, panelW, panelH)
  ctx.strokeStyle = INK
  ctx.lineWidth = 8
  ctx.strokeRect(panelX, panelY, panelW, panelH)

  const boxW = panelW - 80
  const boxH = panelH - 80
  const imgW = image.width || boxW
  const imgH = image.height || boxH
  const scale = Math.min(boxW / imgW, boxH / imgH, 1)
  const drawW = imgW * scale
  const drawH = imgH * scale
  ctx.drawImage(image, panelX + (panelW - drawW) / 2, panelY + (panelH - drawH) / 2, drawW, drawH)

  // Traits, stats and the educational insight.
  ctx.textAlign = 'center'
  ctx.fillStyle = INK
  ctx.font = '900 28px Nunito, sans-serif'
  ctx.fillText(lines.traits, CARD_WIDTH / 2, 575)

  ctx.fillStyle = MUTED
  ctx.font = '800 20px Nunito, sans-serif'
  ctx.fillText(lines.stats, CARD_WIDTH / 2, 620)

  if (data.insight) {
    ctx.fillStyle = MUTED
    ctx.font = '700 italic 18px Nunito, sans-serif'
    ctx.fillText(truncate(data.insight, 46), CARD_WIDTH / 2, 660)
  }

  if (data.epitaph) {
    ctx.fillStyle = INK
    ctx.font = '800 18px Nunito, sans-serif'
    ctx.fillText(truncate(data.epitaph, 48), CARD_WIDTH / 2, 700)
  }

  ctx.fillStyle = MUTED
  ctx.font = '700 16px Nunito, sans-serif'
  ctx.fillText(lines.footer, CARD_WIDTH / 2, 750)

  return out
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}
