import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { CreatureLoreCard } from './CreatureLoreCard'
import { updateUserNotes } from '../collectionDB'
import { useCollectionStore } from '../useCollectionStore'
import type { LoreProfile } from '../../../utils/loreGenerator'

vi.mock('../collectionDB', () => ({ updateUserNotes: vi.fn() }))

const lore: LoreProfile = {
  insightIcon: 'Flame',
  insightTitle: 'Born of Fire',
  insightText: 'It thrives where others wither.',
  fieldNotes: 'Observed basking on warm stone.',
}

describe('CreatureLoreCard', () => {
  beforeEach(() => {
    vi.mocked(updateUserNotes).mockReset().mockResolvedValue(undefined)
    useCollectionStore.setState({ metadata: [] })
  })

  it('shows the stats and the fallbacks without a lore profile', () => {
    render(
      <CreatureLoreCard id="c1" loreProfile={undefined} userNotes={undefined} kills={undefined} foodEaten={3} />,
    )

    expect(screen.getByText(/KILLS:/)).toHaveTextContent('KILLS: 0')
    expect(screen.getByText(/FOOD:/)).toHaveTextContent('FOOD: 3')
    expect(screen.getByText(/mysterious ancient creature/)).toBeInTheDocument()
  })

  it('renders the lore profile and epitaph', () => {
    render(
      <CreatureLoreCard id="c1" loreProfile={lore} userNotes="old" kills={2} foodEaten={1} epitaph="Here lies C1" />,
    )

    expect(screen.getByText('Born of Fire')).toBeInTheDocument()
    expect(screen.getByText('It thrives where others wither.')).toBeInTheDocument()
    expect(screen.getByText(/Observed basking/)).toBeInTheDocument()
    expect(screen.getByText('Here lies C1')).toBeInTheDocument()
  })

  it('renders an icon for every insight type', () => {
    const icons: LoreProfile['insightIcon'][] = ['Flame', 'Zap', 'Shield', 'Dna', 'Activity']

    const { rerender } = render(
      <CreatureLoreCard id="c1" loreProfile={{ ...lore, insightIcon: icons[0] }} userNotes="" kills={0} foodEaten={0} />,
    )
    for (const icon of icons.slice(1)) {
      rerender(
        <CreatureLoreCard id="c1" loreProfile={{ ...lore, insightIcon: icon }} userNotes="" kills={0} foodEaten={0} />,
      )
    }

    expect(screen.getByText('Born of Fire')).toBeInTheDocument()
  })

  it('saves notes on blur and syncs the collection store', async () => {
    useCollectionStore.setState({
      metadata: [{ id: 'c1', name: 'A', size: 'SMALL', movement: 'CRAWLER', diet: 'HERBIVORE', dateSaved: 1 }],
    })
    render(
      <CreatureLoreCard id="c1" loreProfile={undefined} userNotes={undefined} kills={0} foodEaten={0} />,
    )

    const textarea = screen.getByPlaceholderText(/research notes/)
    fireEvent.change(textarea, { target: { value: 'new note' } })
    fireEvent.blur(textarea)

    await waitFor(() => expect(updateUserNotes).toHaveBeenCalledWith('c1', 'new note'))
    await waitFor(() => expect(useCollectionStore.getState().metadata[0].userNotes).toBe('new note'))
  })

  it('logs a failed notes save instead of crashing', async () => {
    vi.mocked(updateUserNotes).mockRejectedValue(new Error('quota'))
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <CreatureLoreCard id="c1" loreProfile={undefined} userNotes={undefined} kills={0} foodEaten={0} />,
    )

    const textarea = screen.getByPlaceholderText(/research notes/)
    fireEvent.change(textarea, { target: { value: 'note' } })
    fireEvent.blur(textarea)

    await waitFor(() => expect(error).toHaveBeenCalled())
    error.mockRestore()
  })
})
