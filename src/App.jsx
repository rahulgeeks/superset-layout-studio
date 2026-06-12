import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from "@dnd-kit/core";
import { useStore } from "./store/useStore";
import ChartPanel from "./components/ChartPanel";
import Canvas from "./components/Canvas";
import ConnectModal from "./components/ConnectModal";
import ExportModal from "./components/ExportModal";
import Toast from "./components/Toast";

export default function App() {
  const isConnected    = useStore((s) => s.isConnected);
  const connection     = useStore((s) => s.connection);
  const clearConnection = useStore((s) => s.clearConnection);
  const addCard        = useStore((s) => s.addCard);
  const moveCard       = useStore((s) => s.moveCard);
  const cards          = useStore((s) => s.cards);
  const pushHistory    = useStore((s) => s.pushHistory);
  const addToast       = useStore((s) => s.addToast);

  const [showConnect, setShowConnect] = useState(false);
  const [showExport,  setShowExport]  = useState(false);
  const [draggedChart, setDraggedChart] = useState(null);

  const dragStartPos = useRef({ x: 0, y: 0 });

  const sensors = useSensors(
    useSensor(MouseSensor,  { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor,  { activationConstraint: { delay: 100, tolerance: 5 } }),
  );

  const handleDragStart = (event) => {
    if (event.active.data.current?.chart) {
      setDraggedChart(event.active.data.current.chart);
    }
    const nativeEvent = event.activatorEvent;
    dragStartPos.current = {
      x: nativeEvent?.clientX ?? 0,
      y: nativeEvent?.clientY ?? 0,
    };
  };

  const handleDragEnd = ({ active, over, delta }) => {
    setDraggedChart(null);

    if (active.data.current?.chart && over?.id === "canvas") {
      const canvasEl = document.getElementById("canvas-drop");
      const rect = canvasEl
        ? canvasEl.getBoundingClientRect()
        : { left: 230, top: 44 };
      const dropX = dragStartPos.current.x + delta.x - rect.left - 150;
      const dropY = dragStartPos.current.y + delta.y - rect.top - 110;
      pushHistory();
      addCard(active.data.current.chart, Math.max(10, dropX), Math.max(10, dropY));
      addToast(`Added "${active.data.current.chart.slice_name}"`, "success");
      return;
    }

    if (active.data.current?.cardId) {
      const card = cards.find((c) => c.id === active.data.current.cardId);
      if (card) {
        pushHistory();
        moveCard(card.id, Math.max(0, card.x + delta.x), Math.max(0, card.y + delta.y));
      }
    }
  };

  const handleExportClick = () => {
    if (!cards.length) { addToast("Add charts to the canvas first", "info"); return; }
    setShowExport(true);
  };

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>

        {/* ── Left panel ── */}
        <ChartPanel />

        {/* ── Main area ── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

          {/* ── Top bar (always visible) ── */}
          <header style={{
            height: 48,
            background: "#fff",
            borderBottom: "1px solid rgba(0,0,0,0.09)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 12px",
            flexShrink: 0,
            zIndex: 50,
            gap: 8,
          }}>
            {/* Brand */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
              <div style={{
                width: 26, height: 26, borderRadius: 7, background: "#18170f",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <i className="ti ti-layout-dashboard" style={{ color: "#fff", fontSize: 13 }} />
              </div>
              <span style={{ fontSize: 13, fontWeight: 600, color: "#18170f" }}>Superset Canvas</span>
              <span style={{
                fontSize: 10, padding: "1px 6px", borderRadius: 99,
                background: "#EEEDFE", color: "#3C3489", fontWeight: 500,
              }}>Builder</span>
            </div>

            {/* ── Centre: Export Dashboard button — always visible ── */}
            <button
              onClick={handleExportClick}
              title="Export dashboard JSON  (Ctrl+E)"
              style={{
                display: "flex", alignItems: "center", gap: 7,
                padding: "0 16px", height: 32, borderRadius: 8,
                background: cards.length ? "#2563eb" : "#e5e7eb",
                color: cards.length ? "#fff" : "#9ca3af",
                border: "none", cursor: cards.length ? "pointer" : "default",
                fontSize: 12, fontWeight: 600,
                boxShadow: cards.length ? "0 2px 8px rgba(37,99,235,0.28)" : "none",
                transition: "background 0.2s, box-shadow 0.2s",
                flexShrink: 0,
              }}
            >
              <i className="ti ti-package-export" style={{ fontSize: 15 }} />
              Export Dashboard
              {cards.length > 0 && (
                <span style={{
                  background: "rgba(255,255,255,0.22)", borderRadius: 99,
                  padding: "1px 7px", fontSize: 10, fontWeight: 700,
                  marginLeft: 2,
                }}>{cards.length}</span>
              )}
              {cards.length > 0 && (
                <span style={{
                  opacity: 0.55, fontSize: 10, fontWeight: 400,
                  marginLeft: 2, letterSpacing: 0,
                }}>⌘E</span>
              )}
            </button>

            {/* Connection controls */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
              <Link
                to="/view"
                style={{
                  display: "flex", alignItems: "center", gap: 6,
                  padding: "0 12px", height: 32, borderRadius: 8,
                  background: "none", border: "1px solid rgba(0,0,0,0.12)",
                  color: "#6a6960", fontSize: 12, fontWeight: 500,
                  textDecoration: "none", cursor: "pointer",
                  transition: "background 0.15s",
                }}
                onMouseEnter={e => e.currentTarget.style.background = "#f4f3f0"}
                onMouseLeave={e => e.currentTarget.style.background = "none"}
              >
                <i className="ti ti-eye" style={{ fontSize: 13 }} />
                View Dashboard
              </Link>
              {isConnected && connection && (
                <span style={{ fontSize: 11, color: "#6a6960", display: "flex", alignItems: "center", gap: 5 }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#1D9E75", display: "inline-block" }} />
                  {connection.baseUrl.replace(/https?:\/\//, "")}
                </span>
              )}
              {isConnected ? (
                <button className="btn btn-sm" onClick={() => { clearConnection(); addToast("Disconnected", "info"); }}>
                  <i className="ti ti-plug-x" style={{ fontSize: 12 }} /> Disconnect
                </button>
              ) : (
                <button className="btn btn-sm btn-primary" onClick={() => setShowConnect(true)}>
                  <i className="ti ti-plug-connected" style={{ fontSize: 12 }} /> Connect to Superset
                </button>
              )}
            </div>
          </header>

          {/* Canvas */}
          <div id="canvas-drop" style={{ flex: 1, position: "relative", overflow: "hidden" }}>
            <Canvas onExport={() => setShowExport(true)} />
          </div>
        </div>
      </div>

      {/* Drag ghost */}
      <DragOverlay dropAnimation={null}>
        {draggedChart && (
          <div style={{
            padding: "6px 10px", background: "#fff",
            border: "1.5px solid #2563eb", borderRadius: 10,
            boxShadow: "0 6px 24px rgba(37,99,235,0.18)",
            display: "flex", alignItems: "center", gap: 7,
            fontSize: 12, fontWeight: 500, color: "#18170f",
            opacity: 0.92, pointerEvents: "none", cursor: "grabbing",
          }}>
            <div style={{
              width: 24, height: 24, borderRadius: 6,
              background: draggedChart.color || "#EEEDFE",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <i className={`ti ${draggedChart.icon || "ti-chart-bar"}`}
                style={{ color: draggedChart.ic || "#3C3489", fontSize: 12 }} />
            </div>
            {draggedChart.slice_name}
          </div>
        )}
      </DragOverlay>

      {showConnect && <ConnectModal onClose={() => setShowConnect(false)} />}
      {showExport  && <ExportModal  onClose={() => setShowExport(false)}  />}
      <Toast />
    </DndContext>
  );
}
