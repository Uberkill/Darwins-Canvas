# ADR 0003: Keep white text on accent colours

## Status
Accepted, with a known accessibility limitation.

## Context
White text on the accent palette fails WCAG AA contrast (measured 1.55:1 to
2.68:1). A side-by-side comparison with dark text was produced.

## Decision
The product owner chose to keep the current look: white on accents is part of
the visual identity.

## Consequences
- The contrast failure is documented as a known limitation, not silently
  ignored (`docs/AUDIT.md`, `docs/QUALITY.md`).
- Automated accessibility checks must not be configured to fail on this known
  issue, or the suite would be permanently red.
- Revisit if the identity changes; the comparison exists in the audit record.
