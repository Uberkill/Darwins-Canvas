# ADR 0004: Canvas pointer-mapping invariant

## Status
Accepted.

## Context
The drawing and terrain canvases map pointer coordinates to a 1024-buffer via
`getCanvasPoint`. If the canvas CSS box ever letterboxes (object-fit: contain
inside a non-matching wrapper), `getBoundingClientRect` and the painted pixels
disagree and every stroke lands offset from the cursor.

## Decision
The drawing surface is always `100cqmin` inside a `container-type: size`
wrapper - a perfect square equal to the smaller dimension. The terrain painter
is the opposite case: its container is world-shaped and the canvas fills it
1:1. Neither may use `aspect-ratio` or `object-fit: contain`.

## Consequences
- Pointer drift cannot be introduced by a layout refactor.
- `getCanvasPoint` keeps a dev-only drift guard that warns when the canvas is
  not square where it must be.
- Documented in the CSS comments next to both canvases; tested by
  `canvasUtils`-adjacent suites and the creation-canvas tests.
