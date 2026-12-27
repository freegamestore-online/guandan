# template-game-cards

The starter is a playable memory match game with three deck sizes, card flips,
pair matching, a timer and a local best score per difficulty. Its grid, card
faces, controls and results use Tailwind utilities on the shared theme tokens.
Card labels expose only the face-down position until a card is revealed.

The template repository's CI builds the real starter and runs nine Chromium
acceptance cases across phone, landscape and desktop dark mode, standalone and
embedded. They cover keyboard flips, matching, difficulty changes, pending-pair
reset, a complete game and best-score persistence. Browser execution and builds
run on GitHub Actions. The template-only browser job is skipped in repositories
created from this starter so it does not require their games to remain Memory Match.

## Mobile viewport defaults

The app starts at device width with page zoom restricted by the viewport meta tag
and `touch-action: pan-x pan-y` in `web/src/index.css`. The root clips horizontal
page overflow; vertical scrolling and explicit inner scrollers remain available.
Keep layouts responsive at 320px and put wide tables/carousels in their own scroll
containers. Maps and game canvases can handle their own gestures.

These defaults also apply when launched from the home screen. Browser or accessibility
settings can override zoom restrictions. FGS compliance requires the viewport zoom
restriction; provide game-level zoom controls for maps or images instead of removing
it. Keep the app's text-size controls available.
