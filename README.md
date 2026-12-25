# Typecast

Typecast turns photos and videos into pictures made of text characters. Everything runs in the browser, so your files never leave your computer.

**[Open Typecast](https://s0uru.github.io/typecast/)**

## Features

- Open, drop or paste a photo or video and see it as text right away
- Four character sets: classic, letters, blocks and binary
- Color, negative, contrast and automatic brightening of dark scenes
- Export as plain text, PNG or animated GIF
- Steam mode: braille-dot art sized to fit into a Steam comment
- Keyboard shortcuts for everything
- English and Polish, picked from the browser language

## Getting started

You need [Node.js](https://nodejs.org).

```
npm install
npm run dev
```

Then open the address shown in the terminal.

## How it works

1. Each frame is scaled down on a canvas until one pixel stands for one character.
2. The brightness of that pixel is calculated from its color.
3. The brightness picks a character, from a space (dark) to `@` (bright).
4. The characters are drawn row by row and tinted with the colors of the original frame.

## Shortcuts

| Key | Action |
| --- | --- |
| `O` | Open a file |
| `V` or `Ctrl+V` | Paste an image |
| `1`–`4` | Character set |
| `K` | Colors |
| `N` | Negative |
| `R` | Brighten |
| `C` | Copy text |
| `P` | Save PNG |
| `G` | Save GIF |
| `S` | Steam mode |
| `F` | Full screen |
| `Space` | Play or pause |
| `M` | Sound |

## Project structure

| File | Purpose |
| --- | --- |
| `src/App.tsx` | The whole screen |
| `src/ascii.ts` | Turns a frame into characters |
| `src/steam.ts` | Framing and dot art for Steam comments |
| `src/gif.ts` | GIF export |
| `src/save.ts` | Saving files, with the share sheet on phones |
| `src/source.ts`, `src/video.ts` | Loading files, seeking and black bar detection |
| `src/effects.ts`, `src/sweep.ts` | Picture animations and the wave that changes the picture |
| `src/Backdrop.tsx` | Animated background |
| `src/snow.ts` | Winter scene on the start screen |
| `src/language.ts` | All texts in English and Polish |

## Built with

React, TypeScript, Vite and [gifenc](https://github.com/mattdesl/gifenc).
