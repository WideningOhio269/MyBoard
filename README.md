# MyBoard

A personal digital whiteboard: one infinite, spatial canvas for thinking, planning and keeping notes you can actually find again.

MyBoard is built for a single person. It is **permanently free and open source, with no monetization, ever.** There are no paid tiers, no accounts and no ads.

## Why it exists

Most note tools bury ideas in lists and folders. MyBoard keeps them where you put them: on a big canvas you can pan and zoom, grouped into Cards, with landmarks to navigate by and pins to keep important things in view. The goal is that notes you can't find again aren't really saved, so finding things again is part of the design, not an afterthought.

It is also built as an **engine with a plugin architecture**, in the spirit of game modding. The core stays small, and new kinds of content (drawings, images, anything else) are meant to plug in without touching core code.

## What works today (prototype)

- Infinite canvas with smooth pan and zoom (mouse drag, scroll wheel, WASD / Q-E)
- **Cards**: create, drag, resize, duplicate and delete, with auto-save
- **Frames**: fixed-size workspaces nested inside a Card, collapsible
- **Rich text boxes** (TipTap): bold, italic, underline, highlights, lists
- **Landmarks**: named points you drop on the canvas that stay the same size at every zoom level
- **Pins**: pin a Card to float in an editable, resizable window that stays on screen while you pan; jump back to the real Card in one click
- Quick-access menu (Space) and fully remappable keybindings in `controls.config.json`
- A soft "text trail" when dragging and panning, tunable in the debug panel (Shift+B)

## Roadmap

1. **Prototype** (now): core canvas, Cards, Frames, text, Landmarks, Pins
2. **V1 web app**: two Whiteboards, drawing inside Cards, Card links with visible lines, a navigation HUD (radar / compass), Chalkboard scratch overlay, Corkboard home screen, Page import. Released for feedback.
3. **V2**: the plugin system, documented so the community can build content types and modules
4. **Desktop app**: a production local executable, so MyBoard runs on your own machine with your data stored locally and no server to host. Collaboration and a plugin marketplace are not planned for V1.

Plans can change as the prototype teaches me things.

## Tech stack

- **Backend:** .NET 10 Web API, C#, Entity Framework Core (SQLite for development, PostgreSQL as the production target)
- **Frontend:** React, TypeScript, Vite, Konva / react-konva, TipTap, Zustand
- API docs via Scalar at `/scalar/v1` while running in development

## Running it locally

You need the .NET 10 SDK and Node.js.

```bash
# 1. Backend (https://localhost:7132)
cd MyBoard.Api
dotnet ef database update      # creates the local SQLite database
dotnet run --launch-profile https

# 2. Frontend (http://localhost:5173), in a second terminal
cd MyBoard.Client
cp .env.example .env
npm install
npm run dev
```

## Project layout

```
MyBoard.Api/      .NET Web API: controllers, services, DTOs, EF Core models and migrations
MyBoard.Client/   React + Konva client
CLAUDE.md         Working notes and architecture decisions for AI-assisted development
```

## Status

Early prototype and a solo project. Expect rough edges and changing structure. A license has not been chosen yet.
