# Spec 04-hush-app

**Status:** Ready for implementation  
**Created:** 2026-12-02  
**Dependencies:** None (foundation spec)

## Quick summary

Build the HUSH app shell and foundation: screen routing, internationalization (English and Hindi), Ghost-voiced error handling, the "How does the Ghost talk?" explainer, settings, and an installable offline PWA.

## Scope

- `src/main.tsx`: Entry point, font imports
- `src/ui/`: All UI components (excluding `src/ui/table/`)
- `index.html`: HTML shell
- `vite.config.ts`: vite-plugin-pwa configuration

## Key deliverables

1. **App shell with routing** (no router library): Title, How to play, Settings, placeholders for Play alone and Play with friends
2. **Internationalization (R37):** English and Hindi, type-safe, remembered on device
3. **Ghost-voiced errors (R33):** 6 error cases, each with a playful Ghost line and one button
4. **"How does the Ghost talk?" explainer (R34):** 5-card animated explainer of the sound protocol
5. **Settings:** Sound toggle, calm mode, language selector
6. **HUSH branding:** Fonts (Cinzel + Inter), color tokens, theme
7. **Offline PWA:** Web manifest, service worker via vite-plugin-pwa

## Files created

- `requirements.md`: 8 functional requirements, 4 non-functional requirements, 3 test requirements
- `design.md`: Architecture, component structure, i18n strategy, test strategy
- `tasks.md`: 29 numbered tasks, each specifying files touched and requirements covered

## Next specs

- **Spec 06-play-alone:** Fill the Play alone placeholder with the full game loop (bots, challenges, clues, voting)
- **Spec 07-ghost-voice:** Sound effects and the Ghost's modem voice
- **Spec 08-multiplayer:** Fill the Play with friends placeholder (join, broadcast, per-player boxes, Curse)
- **Spec 09-table:** The 3D candlelit table scene (`src/ui/table/`)

## Sources

- `docs/planning/12-hush-game-design.md`: Sections "Screens", "Languages, accessibility, speed", requirements R33, R34, R37
- `.kiro/steering/haunted-ui.md`: Visual design principles, color tokens, fonts, Ghost voice guidelines
- `spikes/feel.html`, `spikes/feel.ts`: Design reference (prototype, write fresh code)

## Notes

- Do not implement any task. This spec is the plan.
- The design reference in `spikes/` is a prototype. Write fresh production code in `src/ui/`.
- Use Preact 11 and plain CSS. No UI framework, no CSS framework.
- Fonts are already installed (`@fontsource/cinzel` and `@fontsource/inter`), just import them.
- Icons in `public/icons/` are already present. Use them in the web manifest.
- The service worker is the only part where a plugin (`vite-plugin-pwa`) is allowed.
