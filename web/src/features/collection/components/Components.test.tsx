import { render } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CreatureStatsBadges } from './CreatureStatsBadges';
import { CreatureLoreCard } from './CreatureLoreCard';
import { CatalogThumbnail } from './CatalogThumbnail';
import { getCollectionBlob, getCollectionThumbnail } from '../collectionDB';

vi.mock('../collectionDB', () => ({
  getCollectionBlob: vi.fn(),
  getCollectionThumbnail: vi.fn(),
}));

describe('Collection Components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it('CreatureStatsBadges falls back to HelpCircle on invalid data', () => {
    const { container } = render(
      <CreatureStatsBadges diet="INVALID_DIET" movement="INVALID_MOVE" size="INVALID_SIZE" />
    );
    // HelpCircle uses the lucide-react class or SVG properties.
    // It should render 3 SVGs (since there are 3 badges)
    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBe(3);
    // Check that at least one of them has the color fallback we assigned for HelpCircle: #95a5a6
    // Actually all 3 should be #95a5a6
    svgs.forEach(svg => {
      expect(svg.getAttribute('color') || svg.getAttribute('stroke')).toBe('#95a5a6');
    });
  });

  it('CreatureLoreCard renders fallback for undefined lore', () => {
    const { getByText, getAllByText } = render(
      <CreatureLoreCard 
        id="test_id"
        loreProfile={{
          fieldNotes: 'test lore',
          insightTitle: 'test title',
          insightText: 'test text',
          insightIcon: 'Dna'
        }}
        userNotes="test notes"
        kills={undefined} 
        foodEaten={undefined} 
      />
    );
    expect(getByText(/"test lore"/)).toBeDefined();
    const zeroes = getAllByText('0', { selector: 'span span' });
    expect(zeroes.length).toBe(2);
  });

  it('CreatureLoreCard swaps the notes draft when another creature is selected', () => {
    const { getByRole, rerender } = render(
      <CreatureLoreCard id="creature_a" loreProfile={undefined} userNotes="notes for A" kills={0} foodEaten={0} />
    );
    expect((getByRole('textbox') as HTMLTextAreaElement).value).toBe('notes for A');

    rerender(
      <CreatureLoreCard id="creature_b" loreProfile={undefined} userNotes="notes for B" kills={0} foodEaten={0} />
    );
    expect((getByRole('textbox') as HTMLTextAreaElement).value).toBe('notes for B');
  });

  it('CatalogThumbnail shows a fallback instead of an endless spinner when the blob is missing', async () => {
    (getCollectionThumbnail as any).mockResolvedValue(null);
    (getCollectionBlob as any).mockResolvedValue(null);
    const { container, findByTitle } = render(<CatalogThumbnail id="missing" name="Missing" />);

    await findByTitle('Preview unavailable');
    expect(container.querySelector('.spinner')).toBeNull();
  });

  it('CatalogThumbnail prefers the small thumbnail over the full blob', async () => {
    (getCollectionThumbnail as any).mockResolvedValue('data:image/png;base64,thumb');
    const { findByAltText } = render(<CatalogThumbnail id="thumbed" name="Thumbed" />);

    const img = await findByAltText('Thumbed');
    expect(img.getAttribute('src')).toBe('data:image/png;base64,thumb');
    // The full blob must not be touched when a thumbnail exists.
    expect(getCollectionBlob).not.toHaveBeenCalled();
  });

  it('CatalogThumbnail falls back to the full blob for legacy entries', async () => {
    (getCollectionThumbnail as any).mockResolvedValue(null);
    (getCollectionBlob as any).mockResolvedValue({
      drawingData: 'data:image/png;base64,abc',
      bakedSprites: { IDLE: 'data:image/png;base64,idle' },
    });
    const { findByAltText } = render(<CatalogThumbnail id="found" name="Found Creature" />);

    const img = await findByAltText('Found Creature');
    expect(img.getAttribute('src')).toBe('data:image/png;base64,idle');
  });
});
