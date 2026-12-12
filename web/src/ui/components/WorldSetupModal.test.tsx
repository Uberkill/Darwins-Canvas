
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WorldSetupModal } from './WorldSetupModal';
import { useUIStore } from '../../store/useUIStore';

// Mocks
vi.mock('../../engine/worldRef', () => ({
  worldRef: { current: { scratchpad: {} } },
  TERRAIN_CELL_SIZE: 10
}));

vi.mock('../../constants', () => ({
  getWorldWidth: () => 1000,
  getWorldHeight: () => 1000,
  CAMERA_TILT: 0.4
}));

vi.mock('../../store/useUIStore', () => ({
  useUIStore: vi.fn()
}));

const mockGenerateProcedural = vi.fn();
const mockClearCanvas = vi.fn();
const mockCancelGeneration = vi.fn();
const mockDraftTerrainRef = { current: new Uint8Array(100) };
const mockIsDirtyRef = { current: false };

vi.mock('../../hooks/useTerrainPainter', () => ({
  useTerrainPainter: () => ({
    canvasRef: { current: null },
    cursorRef: { current: null },
    isDirtyRef: mockIsDirtyRef,
    isGenerating: false,
    generateProcedural: mockGenerateProcedural,
    cancelGeneration: mockCancelGeneration,
    clearCanvas: mockClearCanvas,
    draftTerrainRef: mockDraftTerrainRef,
    handlers: {}
  })
}));

describe('WorldSetupModal', () => {
  const mockOnStart = vi.fn();
  const mockOnClose = vi.fn();
  const mockRequestConfirm = vi.fn((_msg, cb) => cb());

  beforeEach(() => {
    vi.clearAllMocks();
    mockIsDirtyRef.current = false;
    (useUIStore as any).mockImplementation((selector: any) => {
      if (typeof selector === 'function') {
        return mockRequestConfirm;
      }
      return {};
    });
  });

  it('renders basic UI', () => {
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);
    expect(screen.getByText('World Setup')).toBeInTheDocument();
    expect(screen.getByText('Pangaea')).toBeInTheDocument();
  });

  it('calls onStart with correct parameters', () => {
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);
    
    // Type a name
    fireEvent.change(screen.getByPlaceholderText('My Ecosystem'), { target: { value: 'Test Map' } });
    
    fireEvent.click(screen.getByText('Start Simulation'));
    expect(mockOnStart).toHaveBeenCalledWith(2, 'pangaea', 'Test Map');
  });

  it('calls onClose and cancels generation', () => {
    const { container } = render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);
    
    const closeBtn = container.querySelector('.close-modal-btn');
    fireEvent.click(closeBtn!);
    
    expect(mockCancelGeneration).toHaveBeenCalled();
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('handles map type selection', () => {
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);
    
    fireEvent.click(screen.getByText('Great Lakes'));
    expect(mockGenerateProcedural).toHaveBeenCalledWith('great-lakes', true);
  });

  it('handles map scale selection', () => {
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);
    
    fireEvent.click(screen.getByText('Large'));
    // Generate should be called again due to multiplier change
    expect(mockGenerateProcedural).toHaveBeenCalled();
  });

  it('offers the Continental scale with its own explanation', () => {
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);

    fireEvent.click(screen.getByText('Continental'));

    expect(mockGenerateProcedural).toHaveBeenCalled();
    expect(screen.getByText(/Max 2250 Creatures/)).toBeInTheDocument();
    expect(screen.getByText(/Four times the room of Large/)).toBeInTheDocument();
  })

  it('handles brush selections', () => {
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);
    
    fireEvent.click(screen.getByText('Water'));
    fireEvent.click(screen.getByText('Dirt'));
    fireEvent.click(screen.getByText('Grass'));
    fireEvent.click(screen.getByText('Rock'));
    
    const slider = screen.getByRole('slider');
    fireEvent.change(slider, { target: { value: 10 } });
    expect(screen.getByText('10')).toBeInTheDocument();
  });

  it('confirms before discarding hand-painted changes on a map switch', () => {
    mockIsDirtyRef.current = true;
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);

    fireEvent.click(screen.getByText('Archipelago'));

    expect(mockRequestConfirm).toHaveBeenCalledWith(
      expect.stringMatching(/Switching maps/),
      expect.any(Function),
    );
    expect(mockGenerateProcedural).toHaveBeenCalledWith('archipelago', true);
  });

  it('confirms before discarding hand-painted changes on a scale change', () => {
    mockIsDirtyRef.current = true;
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);

    fireEvent.click(screen.getByText('Small'));

    expect(mockRequestConfirm).toHaveBeenCalledWith(
      expect.stringMatching(/Changing world size/),
      expect.any(Function),
    );
  });

  it('ignores selecting the scale that is already active', () => {
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);

    fireEvent.click(screen.getByText('Standard'));

    expect(mockRequestConfirm).not.toHaveBeenCalled();
  });

  it('re-rolls the map, confirming first when painted', () => {
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);
    mockGenerateProcedural.mockClear();
    fireEvent.click(screen.getByTitle('Re-roll Map Seed'));
    expect(mockGenerateProcedural).toHaveBeenCalledTimes(1);

    mockIsDirtyRef.current = true;
    fireEvent.click(screen.getByTitle('Re-roll Map Seed'));
    expect(mockRequestConfirm).toHaveBeenCalledWith(
      expect.stringMatching(/Re-rolling/),
      expect.any(Function),
    );
  });

  it('clears the canvas when switching to the blank canvas', () => {
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);

    fireEvent.click(screen.getByText('Blank Canvas'));

    expect(mockClearCanvas).toHaveBeenCalled();
  });

  it('selects every map type', () => {
    render(<WorldSetupModal onStart={mockOnStart} onClose={mockOnClose} />);
    mockGenerateProcedural.mockClear();

    for (const name of ['Great Lakes', 'Archipelago', 'Pangaea', 'Chaos']) {
      fireEvent.click(screen.getByText(name));
    }

    expect(mockGenerateProcedural).toHaveBeenCalledTimes(4);
  });
});
