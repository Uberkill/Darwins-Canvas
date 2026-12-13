import { render, screen, fireEvent, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const lineageMock = vi.hoisted(() => ({
  ancestry: [] as Array<Record<string, unknown>>,
  descendants: [] as Array<Record<string, unknown>>,
  dynasty: undefined as string | undefined,
  renameCreature: vi.fn(),
}))

vi.mock('../engine/lineage', () => ({
  getAncestry: () => lineageMock.ancestry,
  getLivingDescendants: () => lineageMock.descendants,
  getDynasty: () => lineageMock.dynasty,
  renameCreature: (...args: unknown[]) => lineageMock.renameCreature(...args),
}))

vi.mock('../engine/audioEngine', () => ({ audio: { playUIPop: vi.fn() } }))

import { CreatureInspector } from './CreatureInspector'
import { worldRef } from '../engine/worldRef'
import { createMockWorld, createMockCreature } from '../test/factories'
import { useUIStore } from '../store/useUIStore'
import { useTrackingStore } from '../features/tracking/useTrackingStore'
import { useRewardsStore } from '../features/rewards/useRewardsStore'
import { audio } from '../engine/audioEngine'

function setup(creatureOverrides: Record<string, unknown> = {}) {
  const creature = createMockCreature({ id: 'c1', name: 'Chunky', ...creatureOverrides })
  worldRef.current = createMockWorld({ creatures: [creature] })
  useUIStore.setState({ selectedCreatureId: 'c1' })
  return creature
}

describe('CreatureInspector', () => {
  beforeEach(() => {
    lineageMock.ancestry = []
    lineageMock.descendants = []
    lineageMock.dynasty = undefined
    lineageMock.renameCreature.mockClear()
    useTrackingStore.setState({ trackedIds: new Set(), unreadReports: 0 })
    useRewardsStore.setState({ unlocks: [] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders nothing without a selected creature', () => {
    worldRef.current = createMockWorld()
    useUIStore.setState({ selectedCreatureId: null })
    const { container } = render(<CreatureInspector />)

    expect(container).toBeEmptyDOMElement()
  })

  it('shows the selected creature with its vitals', async () => {
    setup({ diet: 'HERBIVORE', movement: 'CRAWLER', level: 2, intent: 'Looking for food', behavior: 'EATING', state: 'IDLE', health: 50, maxHealth: 100 })

    render(<CreatureInspector />)

    expect(await screen.findByText('Chunky')).toBeInTheDocument()
    expect(screen.getByText(/HERBIVORE • CRAWLER • Level 2/)).toBeInTheDocument()
    expect(screen.getByText('"Looking for food"')).toBeInTheDocument()
    expect(screen.getByText('EATING (IDLE)')).toBeInTheDocument()
    expect(screen.getByText('50 / 100')).toBeInTheDocument()
  })

  it('shows the creature dynasty when the registry has one', async () => {
    setup()
    lineageMock.dynasty = 'House Founder'

    render(<CreatureInspector />)

    expect(await screen.findByText('House Founder')).toBeInTheDocument()
  })

  it('shows the creature role when it has earned one', async () => {
    setup({ skills: { MINER: 20 } })

    render(<CreatureInspector />)

    expect(await screen.findByText('Miner Lv 2')).toBeInTheDocument()
  })

  it('shows the creature current job', async () => {
    setup()
    worldRef.current.structures = [{
      id: 's1', type: 'FARM', x: 0, y: 0, clanId: 'clan-a',
      health: 80, maxHealth: 80, progress: 0.4, wood: 1,
    }]
    worldRef.current.scratchpad.workOrders = new Map([['c1', {
      structureId: 's1', phase: 'BUILD', resource: 'WOOD',
      gatherX: 0, gatherY: 0, timer: 0, carried: 0, fromStockpile: false,
    }]])

    render(<CreatureInspector />)

    expect(await screen.findByText('Building wood - Farm')).toBeInTheDocument()
  })

  it('renames the creature from the header', async () => {
    setup()
    render(<CreatureInspector />)

    fireEvent.click(await screen.findByRole('button', { name: 'Rename creature' }))
    const input = screen.getByRole('textbox', { name: 'Creature name' })
    fireEvent.change(input, { target: { value: 'Chunky II' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(lineageMock.renameCreature).toHaveBeenCalledWith(worldRef.current, 'c1', 'Chunky II')
    expect(screen.getByText('Chunky II')).toBeInTheDocument()
  })

  it('cancels a rename on Escape', async () => {
    setup()
    render(<CreatureInspector />)

    fireEvent.click(await screen.findByRole('button', { name: 'Rename creature' }))
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Creature name' }), { key: 'Escape' })

    expect(lineageMock.renameCreature).not.toHaveBeenCalled()
    expect(screen.getByText('Chunky')).toBeInTheDocument()
  })

  it('shows the creature\'s clan and its living size', async () => {
    setup({ clanId: 'clan-a' })
    worldRef.current.clans = [{ id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
    worldRef.current.creatures.push(createMockCreature({ clanId: 'clan-a' }))

    render(<CreatureInspector />)

    expect(await screen.findByText('Ember Kin')).toBeInTheDocument()
    expect(screen.getByText('2 members')).toBeInTheDocument()
  })

  it('uses the researched pin capacity', async () => {
    setup()
    useRewardsStore.setState({ unlocks: ['research:field-notebook'] })
    useTrackingStore.setState({ trackedIds: new Set(['a', 'b', 'c']) })

    render(<CreatureInspector />)

    // Three pins is full only at the base capacity of three.
    expect(await screen.findByText('Tag for Research')).toBeInTheDocument()
  })

  it('shows generation, veteran and boss badges when earned', async () => {
    setup({ generation: 2, kills: 4, level: 5 })

    render(<CreatureInspector />)

    expect(await screen.findByText('Gen 2')).toBeInTheDocument()
    expect(screen.getByText('Veteran')).toBeInTheDocument()
    expect(screen.getByText('BOSS')).toBeInTheDocument()
  })

  it('labels XP per diet', async () => {
    setup({ diet: 'CARNIVORE', kills: 3, level: 2 })
    const { unmount } = render(<CreatureInspector />)
    await screen.findByText('Chunky')
    expect(document.querySelector('.inspector-xp-text')?.textContent).toMatch(/Kills$/)
    unmount()

    setup({ diet: 'OMNIVORE' })
    render(<CreatureInspector />)
    await screen.findByText('Chunky')
    expect(document.querySelector('.inspector-xp-text')?.textContent).toMatch(/Omni-XP$/)
  })

  it('tags the creature for research and reports the tracked states', async () => {
    setup()
    const { unmount } = render(<CreatureInspector />)

    fireEvent.click(await screen.findByRole('button', { name: /Tag for Research/ }))

    expect(useTrackingStore.getState().trackedIds.has('c1')).toBe(true)
    expect(audio.playUIPop).toHaveBeenCalled()
    unmount()

    useTrackingStore.setState({ trackedIds: new Set(['c1']) })
    render(<CreatureInspector />)
    expect(await screen.findByRole('button', { name: /Tracking Active/ })).toBeDisabled()
  })

  it('disables tagging when research capacity is full', async () => {
    setup()
    useTrackingStore.setState({ trackedIds: new Set(['a', 'b', 'c']) })

    render(<CreatureInspector />)

    expect(await screen.findByRole('button', { name: /Research Capacity Full/ })).toBeDisabled()
  })

  it('closes from the X button', async () => {
    setup()
    render(<CreatureInspector />)

    fireEvent.click(await screen.findByRole('button', { name: 'Close creature inspector' }))

    expect(useUIStore.getState().selectedCreatureId).toBeNull()
  })

  it('drops the selection when the creature dies, on the next poll', async () => {
    vi.useFakeTimers()
    setup()
    render(<CreatureInspector />)
    expect(screen.getByText('Chunky')).toBeInTheDocument()

    act(() => {
      worldRef.current.creatures = []
      vi.advanceTimersByTime(150)
    })

    expect(useUIStore.getState().selectedCreatureId).toBeNull()
  })

  it('refreshes the vitals on the 7 Hz poll', async () => {
    vi.useFakeTimers()
    setup({ health: 80, maxHealth: 100, stamina: 40, maxStamina: 100 })
    render(<CreatureInspector />)
    expect(screen.getByText('80 / 100')).toBeInTheDocument()

    act(() => {
      worldRef.current.creatures[0].health = 10
      vi.advanceTimersByTime(150)
    })

    expect(screen.getByText('10 / 100')).toBeInTheDocument()
  })

  it('renders the lineage section with ancestry and descendants', async () => {
    lineageMock.ancestry = [{ id: 'a', name: 'Grandma', generation: 2, diet: 'HERBIVORE' }]
    lineageMock.descendants = [{ id: 'd' }]
    setup()

    render(<CreatureInspector />)

    expect(await screen.findByText('Grandma')).toBeInTheDocument()
    expect(screen.getByText('Gen 2 - herbivore')).toBeInTheDocument()
    expect(screen.getByText('1 living descendant')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'View full family tree' }))
    expect(screen.getByRole('dialog', { name: 'Family tree' })).toBeInTheDocument()
  })

  it('shows no descendants when none are alive', async () => {
    lineageMock.ancestry = [{ id: 'a', name: 'Grandma', generation: 2, diet: 'HERBIVORE' }]
    lineageMock.descendants = []
    setup()

    render(<CreatureInspector />)

    expect(await screen.findByText('No living descendants')).toBeInTheDocument()
  })
})
