# Line-Clear Effects: Traditional and Modern

This document records the proposed visual direction for completed rows. It is a design specification, not a claim that either style is currently selectable or implemented in the game.

## Goals

- Keep line-clear feedback readable and fast.
- Offer a restrained, retro presentation and a more expressive presentation.
- Keep animation cosmetic: scoring and row removal must not depend on CSS finishing or a timer in the game model.
- Respect reduced-motion preferences.

## Traditional: Game Boy-style flash

The completed row blinks to a light color and is then removed. There is no board movement, scaling, fading particle burst, or other motion.

- **Visual treatment:** white/light flash against the row's existing block colors.
- **Duration:** about 250 ms total.
- **Motion:** none; use a stepped blink rather than a transform.
- **Feedback:** crisp and familiar, with minimal distraction.

Illustrative CSS:

```css
.line-clear-traditional {
  /* Apply this class to the completed row; animate its block cells. */
}

.line-clear-traditional > .cell {
  animation: gb-flash 125ms steps(2, end) 2 forwards;
}

@keyframes gb-flash {
  0%, 100% { background-color: #fff; }
  50% { background-color: transparent; }
}
```

The game should remove the completed row at the end of the visual effect, or immediately when motion is reduced. The animation must not be the authority for whether a row has cleared.

## Modern: bright flash and impact

The modern treatment layers a brighter color/brightness shift with a small pop and a short board shake. Particle bursts are an optional later enhancement, not required for the first modern version.

- **Visual treatment:** brighter glow and color saturation, then fade/shrink.
- **Duration:** about 600 ms for the row effect.
- **Motion:** subtle row pop; shake the board only when four rows clear at once.
- **Feedback:** more dramatic, while keeping singles, doubles, and triples comparatively clean.
- **Particles:** optional follow-up; if added, use a small bounded count and keep them decorative.

Illustrative CSS:

```css
.line-clear-modern {
  animation: modern-flash 600ms ease-out forwards;
}

@keyframes modern-flash {
  0%   { filter: brightness(1) saturate(1); transform: scaleY(1); opacity: 1; }
  20%  { filter: brightness(2.5) saturate(1.7); transform: scaleY(1.08); opacity: 1; }
  60%  { filter: brightness(1.6) saturate(1.2); transform: scaleY(1); opacity: 1; }
  100% { filter: brightness(1); transform: scaleY(0.2); opacity: 0; }
}

.board.is-shaking {
  animation: board-shake 400ms ease-out;
}

@keyframes board-shake {
  0%, 100% { transform: translate(0, 0); }
  20% { transform: translate(-3px, 2px); }
  40% { transform: translate(3px, -2px); }
  60% { transform: translate(-2px, -1px); }
  80% { transform: translate(2px, 1px); }
}
```

These values are starting points, not a requirement to reproduce a particular commercial game's look. Keep the shake small and short so it does not obscure the board or interfere with controls. Apply the shake class to the inner playfield, not to an outer element that already animates its transform.

## Recommended rollout

1. Ship the traditional flash first.
2. Add a very small scale-Y pop to the modern row effect.
3. Add the board shake only for a four-line clear.
4. Consider particles only after the simpler effects are tested and still need more feedback.

This keeps one-line clears snappy and makes a four-line clear feel special. If both styles become selectable, persist the player's choice using the project's existing settings approach; do not add a preference-storage dependency just for this effect.

## Implementation contract

- Identify the number and positions of completed rows once, then derive score and board state from that result. Do not mutate a captured board from delayed callbacks.
- Start the selected visual treatment for the affected rows. A four-line clear may also mark the board as shaking in modern mode.
- Remove rows and settle the board exactly once when the visual effect completes. If the effect is interrupted, disabled, or reduced-motion is requested, complete the board update immediately instead of leaving gameplay stuck.
- Keep the clear state scoped to the current clear event so a later clear cannot inherit stale classes or callbacks.
- Do not delay scoring or make it depend on animation frames. A missed animation must never lose a clear or award points twice.
- Use `prefers-reduced-motion: reduce` to replace shaking/scaling with a brief high-contrast flash or immediate removal.
- Test single, double, triple, and four-line clears in both styles, including rapid consecutive clears, pause/restart during an effect, and reduced-motion behavior.

## Current implementation status

As of this documentation change, these are design directions only. The game does not yet expose traditional/modern line-clear settings, and the CSS examples above are illustrative rather than wired into gameplay. Implementing the effect requires coordinating the board clear lifecycle with the rendered row animation before describing either style as available.
