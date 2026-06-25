Replace every hardcoded and tokenised colour in the app with the new 5-colour palette extracted from the uploaded image.

### New palette (hex values)
| Token        | Hex       | Role                                |
|--------------|-----------|-------------------------------------|
| navy         | #182045   | Primary dark / backgrounds / ink      |
| steel        | #3D7590   | Secondary cool accent / map dots    |
| gold         | #FDC43E   | Primary CTA / energetic accent      |
| tan          | #E4B486   | Warm accent / tags / chips          |
| cream        | #EFE8D8   | Surfaces / off-white backgrounds    |
| cream-line   | #D4C8B8   | Borders / dividers                  |
| muted        | #8B7E6B   | Secondary text / placeholders       |

### Files to edit
1. **src/styles.css**  
   - Update `@theme` tokens (`--color-navy`, `--color-coral`, `--color-teal`, `--color-blue`, `--color-offwhite`, `--color-ink`, `--color-kmuted`, `--color-line`).  
   - Update `:root` variables (`--background`, `--primary`, `--secondary`, `--muted`, `--accent`, `--border`, etc.).  
   - Update `@utility` keyframe tint references (radial gradients).

2. **src/lib/orbit-mock.ts**  
   - Remap `vibeColor` values in `CLUSTERS` to the new palette:  
     `#EB7A63` → `#E4B486`, `#00B0F0` → `#3D7590`, `#29B6CC` → `#FDC43E`.

3. **src/routes/gate.tsx**  
   - Replace `#0E2841` → `#182045`, `#EB7A63` → `#FDC43E` (button bg + shadow), radial-glow tints → `rgba(253,196,62,…)` and `rgba(61,117,144,…)`.

4. **src/routes/map.tsx**  
   - Replace `#0E2841`, `#EB7A63`, `#29B6CC`, `#6B7689` references with new mapped colours.

5. **src/routes/onboarding.tsx**  
   - Replace `#0E2841`, `#6B7689`, `#E3E8F0`, `#F4F6FA` with navy, muted, cream-line, cream.

6. **src/routes/cluster.$id.tsx**  
   - Replace `#0E2841`, `#6B7689`, `#F4F6FA`, `#EB7A63`, `#E3E8F0` with new equivalents.

7. **src/routes/stopped.tsx**  
   - Replace `#0E2841`, `rgba(14,40,65,…)`, `#EB7A63`, `#E3E8F0` with new equivalents.

8. **src/components/OrbitMark.tsx**  
   - Update gradient from `linear-gradient(135deg, #29B6CC, #00B0F0)` → `linear-gradient(135deg, #3D7590, #182045)` and shadow tint.

9. **src/components/MapCanvas.tsx**  
   - Update map overlay radial gradients, user-dot colour (`#00B0F0` → `#3D7590`), shadow tints.

10. **src/components/SlideToStop.tsx**  
    - Update track bg (`#0E2841` → `#182045`) and fill (`#9A6A6A` → `#E4B486`), stroke colour (`#0E2841` → `#182045`).

11. **src/components/FilterSheet.tsx**  
    - Update chip active/idle colours and text colours to match new palette.

### Out of scope
- No functional changes, layout changes, or component logic changes.  
- No new images or assets.  
- The map background image (`athens-map.jpg`) stays as-is; only CSS overlays and tints change.

### Acceptance criteria
- `tsc --noEmit` passes with zero errors after the swap.  
- Every screen (gate, map, onboarding, cluster, stopped, filter sheet) visibly uses the new palette with no orphaned old colours.