# CLAUDE.md - MyBoard Project Instructions

> Read `MYBOARD_AI_CONTEXT.md` in this same directory for full product vocabulary, database schema, plugin architecture, and V1 MVP scope before making any architectural decisions.

---

## What Is MyBoard

A personal digital whiteboard app — infinite spatial canvas for solo use. Permanently free, open source, zero monetization ever. Built as an engine with a plugin architecture (think Minecraft/Skyrim modding) where community modules extend functionality without touching core code.

**Solo developer project. Keep the stack lean.**

---

## Tech Stack

- **Backend:** .NET 10 Web API, C#, Entity Framework Core, SQLite (dev), PostgreSQL (prod target)
- **Frontend:** React, TypeScript, Vite, Konva.js / react-konva
- **Dev tools:** Visual Studio (backend), VS Code (frontend)
- **API docs:** Scalar UI at `/scalar/v1`
- **Test board (`test` branch):** frontend `http://localhost:5173`, backend `https://localhost:7132`, database `myboard_dev.db`
- **Main board (`main` branch, real notes):** frontend `http://localhost:5174`, backend `https://localhost:7133`, database `myboard_main.db`

---

## Branches

- `test` is where all work goes. Branch from it and open pull requests into it, or commit to it directly.
- `main` is the stable board that holds real notes. Never push to it. It only receives pull requests from `test`, which the developer merges.
- Merge `test` into `main` with a merge commit, not a squash.
- Never read, edit, migrate or delete `myboard_main.db` unless asked.

---

## Current Project State

### Backend — Working
- All 7 EF Core models: Whiteboard, Card, Frame, ContentBlock, CardLink, Landmark, Page
- Migrations applied to SQLite dev database
- Controllers built: WhiteboardsController, CardsController, FramesController
- FramesController nested at `api/cards/{cardId}/frames`
- Plugin infrastructure defined: `IContentTypePlugin` interface + `ContentTypeRegistry`
- ContentBlocks pattern: Cards and Frames are pure containers, all content lives in typed ContentBlock records with `content_type_key` and `content_json`

### Frontend — Working
- Konva canvas with dark mode, dot grid background
- Smooth zoom (scroll wheel)
- Mouse-drag panning + WASD panning
- Card creation, drag, resize (Transformer-based)
- Right-click toggles resize mode, left-click for focus
- Card position and size persist to backend
- Quick access menu (Space key)
- Debug overlay
- All keybindings loaded from `public/controls.config.json` via `controlsService.ts` with `matchesBinding` helper

### Pending / In Progress
- Frame model has PositionX/PositionY added but migration not yet run
- Frame frontend rendering not started (flat draggable objects bounded within parent Card)
- Frame collapse/minimize to post-it indicator not started
- Text editor not started (PowerPoint-style draggable/resizable text boxes)
- Undo/redo system not started (must be first-class, not bolted on)

---

## Architecture Decisions (Locked In — Do Not Change)

1. **ContentBlocks pattern:** Cards and Frames are pure containers. All content is stored in ContentBlock records with `content_type_key` and `content_json`. This is what makes plugin extensibility work.

2. **Plugin registry:** Built-in content types register through the same `IContentTypePlugin` / `ContentTypeRegistry` pattern that community modules will use. No special-casing built-in types.

3. **Nested routes:** Child resources use nested routes for readability. Example: `api/cards/{cardId}/frames`. Route wins over body for parent IDs on create. Parent-ownership guard on child fetches.

4. **TextContent architecture:** Multiple text boxes per Card/Frame stored as a single TextContent entity with an array of text box objects — NOT separate ContentBlock records per text box. Drawing layer sits above text layer. Text boxes constrained within Frame boundaries, no overflow.

5. **Two-Whiteboard limit:** This is a product philosophy decision (unified thinking), not a paywall. Never implement anything that implies a paid tier.

---

## Coding Conventions (Always Follow)

### Namespace
- Root namespace is `MyBoard.Api` — every new backend file must use this. This has been a recurring source of errors.

### Region Comments
- ALL code files use `// #region name` and `// #endregion name` for section navigation via Ctrl+F. This is a standing convention for every file, backend and frontend.

### Backend Standards
- Controllers handle HTTP only — no business logic
- Services contain all business logic
- DTOs define all API contracts — never expose raw entity models from endpoints
- EF Core migrations for all schema changes — never edit the database directly
- Do not call `_context.Cards.Add()` on already-tracked entities during updates (this bug has been fixed once already)
- Schema must work on both SQLite and PostgreSQL — avoid provider-specific features
- `Program.cs` is startup and DI registration only — no logic

### Frontend Standards
- Keybindings defined in `public/controls.config.json`, not hardcoded
- Use `matchesBinding` from `controlsService.ts` for all input handling

### General
- Descriptive names for everything
- Comments explain purpose and non-obvious decisions, not every line
- Structured error handling throughout
- Never hardcode environment-specific values
- Never hardcode content types — always go through ContentTypeRegistry

---

## Communication Preferences

- **Ask ONE question at a time.** Do not pose multiple questions in a single message — this is a standing rule.
- Explain the reasoning behind architectural decisions before committing, not just what to do.
- Flag bugs or inconsistencies proactively when you spot them.
- Feature ideas are welcome once you have sufficient context about the project.
- When comparing concepts, Blazor-to-React analogies are helpful (developer is coming from Blazor).

---

## Product Vocabulary (Use Exactly)

- **Whiteboard** — infinite canvas (max 2)
- **Card** — fundamental working unit on canvas
- **Frame** — fixed-size workspace inside a Card
- **ContentBlock** — typed content record inside Card or Frame
- **Pin** — Global (HUD-snapped) or Local (parent-scoped)
- **Landmark** — named navigation anchor with mini-map support
- **Page** — imported file content, not a working surface
- **Chalkboard** — temporary scratch overlay, wipes on close
- **Corkboard** — read-only startup home screen

See `MYBOARD_AI_CONTEXT.md` for full definitions.

---

## V1 MVP Scope (Do Not Add Features Beyond This)

Two Whiteboards, infinite canvas, Cards (create/move/resize/delete/auto-save), Card editor (text + drawing), Frames inside Cards, Global Pins, Landmarks + mini-map, Card links with visible lines, Chalkboard overlay, Corkboard home screen, Page import, plugin registry infrastructure.

**Not in V1:** Local Pins, Chalkboard promote-to-Whiteboard, collaboration, OCR, desktop app, community plugin marketplace, authentication.

Full scope details in `MYBOARD_AI_CONTEXT.md` Section 8.

---

## Roadmap

Prototype (current) → V1 web app for feedback → V2 with plugin documentation → Production local executable.