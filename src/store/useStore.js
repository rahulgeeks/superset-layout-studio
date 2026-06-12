import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'

export const GRID = 20 // px per grid cell

export const snapToGrid = (v) => Math.round(v / GRID) * GRID

let toastId = 0

export const useStore = create(
  immer((set) => ({

    // ── Connection ────────────────────────────────────────────────────────
    connection: null,   // { baseUrl, token, username, client }
    isConnected: false,

    setConnection: (conn) => set((s) => { s.connection = conn; s.isConnected = true }),
    clearConnection: () => set((s) => { s.connection = null; s.isConnected = false; s.apiCharts = [] }),

    // ── API charts (fetched from Superset) ────────────────────────────────
    apiCharts: [],
    setApiCharts: (charts) => set((s) => { s.apiCharts = charts }),

    // ── Canvas cards ──────────────────────────────────────────────────────
    // card: { id, chart, x, y, w, h, liveData, loading, error }
    cards: [],
    selectedCardId: null,

    addCard: (chart, x, y) =>
      set((s) => {
        s.cards.push({
          id: `card-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,
          chart,
          x: snapToGrid(Math.max(0, x)),
          y: snapToGrid(Math.max(0, y)),
          w: GRID * 20,   // 400px
          h: GRID * 14,   // 280px
          liveData: null,
          loading: false,
          error: null,
        })
      }),

    moveCard: (id, x, y) =>
      set((s) => {
        const c = s.cards.find((c) => c.id === id)
        if (c) { c.x = snapToGrid(Math.max(0, x)); c.y = snapToGrid(Math.max(0, y)) }
      }),

    resizeCard: (id, w, h) =>
      set((s) => {
        const c = s.cards.find((c) => c.id === id)
        if (c) {
          c.w = snapToGrid(Math.max(GRID * 10, w))   // min 200px
          c.h = snapToGrid(Math.max(GRID * 8,  h))   // min 160px
        }
      }),

    removeCard: (id) =>
      set((s) => {
        s.cards = s.cards.filter((c) => c.id !== id)
        if (s.selectedCardId === id) s.selectedCardId = null
      }),

    clearCanvas: () => set((s) => { s.cards = []; s.selectedCardId = null }),
    selectCard:  (id) => set((s) => { s.selectedCardId = id }),

    setCardLiveData: (id, data) =>
      set((s) => {
        const c = s.cards.find((c) => c.id === id)
        if (c) {
          c.liveData = data
          c.loading = false
          c.error = null
          // Store the exact query_context POST body on the chart for export
          if (data._query_context) c.chart._query_context = data._query_context
        }
      }),

    setCardLoading: (id, loading) =>
      set((s) => {
        const c = s.cards.find((c) => c.id === id)
        if (c) c.loading = loading
      }),

    setCardError: (id, error) =>
      set((s) => {
        const c = s.cards.find((c) => c.id === id)
        if (c) { c.error = error; c.loading = false }
      }),

    // ── History (undo) ────────────────────────────────────────────────────
    history: [],

    pushHistory: () =>
      set((s) => {
        s.history.push(JSON.parse(JSON.stringify(s.cards)))
        if (s.history.length > 30) s.history.shift()
      }),

    undo: () =>
      set((s) => {
        if (!s.history.length) return
        s.cards = s.history.pop()
      }),

    // ── Toasts ────────────────────────────────────────────────────────────
    toasts: [],

    addToast: (message, type = 'info') => {
      const id = ++toastId
      set((s) => { s.toasts.push({ id, message, type }) })
      setTimeout(() => set((s) => { s.toasts = s.toasts.filter((t) => t.id !== id) }), 3500)
    },

    removeToast: (id) => set((s) => { s.toasts = s.toasts.filter((t) => t.id !== id) }),
  }))
)
