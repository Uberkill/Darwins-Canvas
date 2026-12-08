import { render, fireEvent, screen } from '@testing-library/react';
import { useRef } from 'react';
import { describe, it, expect } from 'vitest';
import { useFocusTrap } from './useFocusTrap';

function Harness({ active }: { active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, active);
  return (
    <div ref={ref}>
      <button>first</button>
      <button>last</button>
    </div>
  );
}

describe('useFocusTrap', () => {
  it('focuses the first focusable element when activated', () => {
    render(<Harness active />);
    expect(screen.getByText('first')).toHaveFocus();
  });

  it('does nothing when inactive', () => {
    render(<Harness active={false} />);
    expect(screen.getByText('first')).not.toHaveFocus();
  });

  it('wraps Tab from the last element back to the first', () => {
    render(<Harness active />);
    screen.getByText('last').focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(screen.getByText('first')).toHaveFocus();
  });

  it('wraps Shift+Tab from the first element to the last', () => {
    render(<Harness active />);
    screen.getByText('first').focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(screen.getByText('last')).toHaveFocus();
  });
});
