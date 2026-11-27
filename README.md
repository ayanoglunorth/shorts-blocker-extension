<div align="center">
  <img src="assets/icon128.png" alt="Shorts Blocker logo" width="96" height="96">

  # Shorts Blocker Extension

  **A Chrome extension that removes YouTube Shorts from the interface and collects nothing.**

  [![CI](https://github.com/ayanoglunorth/shorts-blocker-extension/actions/workflows/ci.yml/badge.svg)](https://github.com/ayanoglunorth/shorts-blocker-extension/actions/workflows/ci.yml)
</div>

Shorts Blocker hides YouTube Shorts shelves, search results, links and video cards, and keeps hiding them as YouTube loads new content without a page refresh. A second toggle also hides player end screens, cards and channel-branding overlays.

It is Manifest V3, runs only on YouTube, and has two permissions: `storage` for the two toggles and host access to YouTube. There is no remote code, analytics or telemetry, and no account.

## Install

1. Clone or download this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and select the repository root.

Turkish instructions: [docs/KULLANIM.md](docs/KULLANIM.md).

## Use

The toolbar popup has one switch for Shorts and one for player overlays. Changes apply to open YouTube tabs immediately, with no reload.

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Remember the two toggles |
| YouTube host access | Run the content script on YouTube only |

## Development

Needs Node.js 20 or newer.

```bash
npm ci
npm run check
npm run build     # writes dist/, which is not tracked
```

CI runs the same checks plus `npm audit` on every push and pull request.

YouTube changes its markup often, so selectors can need updating after an interface change. It targets Chromium browsers with Manifest V3 support. Security reports go through [SECURITY.md](SECURITY.md). For anything else, open an issue with the page, browser version and steps to reproduce.

[MIT](LICENSE)
