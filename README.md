# Superset Canvas Builder v2

Drag-and-drop dashboard layout builder for Apache Superset.

## Quick Start

```bash
npm install
npm run dev
```

## Features

- **Demo mode** — 40+ chart types with live ECharts previews out of the box (no Superset required)
- **Connect to Superset** — enter your Superset URL + credentials or API token; all your real charts populate the panel
- **Drag & Drop** — powered by `@dnd-kit/core`; drag from panel onto canvas, move cards freely
- **Resize** — drag the SE corner handle or click S / M / L presets per card
- **Undo** — up to 30 history snapshots; `Ctrl+Z` or toolbar button
- **Keyboard shortcuts** — `Del` remove selected card, `Ctrl+Z` undo, `Ctrl+E` export, `Esc` deselect
- **Export JSON** — download a structured layout JSON ready to POST to your own API

## Export JSON Schema

```json
{
  "version": "2.0",
  "exported_at": "...",
  "layout": [
    {
      "id": "card-...",
      "order": 0,
      "chart_id": 42,
      "slice_id": 42,
      "slice_name": "Monthly Revenue",
      "viz_type": "echarts_timeseries_bar",
      "datasource_id": 3,
      "datasource_type": "table",
      "position": { "x": 20, "y": 80 },
      "size": { "w": 320, "h": 240 },
      "params": { }
    }
  ]
}
```

## Libraries Used

| Library | Purpose |
|---|---|
| `@dnd-kit/core` | Drag and drop (panel → canvas, move cards) |
| `react-resizable` | Resize handles on cards |
| `@tanstack/react-query` | API fetch state management |
| `axios` | HTTP client with auth interceptors |
| `zustand` + `immer` | Global state + immutable updates |
| `echarts-for-react` | Live chart previews (same engine as Superset) |
| `cmdk` | Command-palette chart search |
| `react-hotkeys-hook` | Keyboard shortcuts |
| `file-saver` | Download JSON export |
| `jwt-decode` | Inspect token expiry |
