import { useState } from "react";
import { useStore } from "../store/useStore";
import {
  loginSuperset,
  createApiClient,
  fetchAllCharts,
} from "../api/superset";

export default function ConnectModal({ onClose }) {
  const setConnection = useStore((s) => s.setConnection);
  const setApiCharts = useStore((s) => s.setApiCharts);
  const addToast = useStore((s) => s.addToast);

  const [form, setForm] = useState({
    url: "https://analytics.thriwe.com/",
    username: "rahul",
    password: "sph57l%UgItq",
    token: "",
  });
  const [authMode, setAuthMode] = useState("credentials"); // 'credentials' | 'token'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleConnect = async () => {
    setError("");
    const baseUrl = form.url.trim().replace(/\/$/, "");
    if (!baseUrl) {
      setError("Superset URL is required");
      return;
    }

    setLoading(true);
    try {
      let token = form.token.trim();

      if (authMode === "credentials") {
        if (!form.username || !form.password) {
          setError("Username and password required");
          setLoading(false);
          return;
        }
        token = await loginSuperset(baseUrl, form.username, form.password);
      } else {
        if (!token) {
          setError("API token is required");
          setLoading(false);
          return;
        }
      }

      const client = createApiClient(baseUrl, token);
      const charts = await fetchAllCharts(client);

      setConnection({ baseUrl, token, username: form.username, client });
      setApiCharts(charts);
      addToast(`Connected — ${charts.length} charts loaded`, "success");
      onClose();
    } catch (err) {
      setError(err.message || "Connection failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 14,
              fontWeight: 500,
            }}
          >
            <i
              className="ti ti-plug-connected"
              style={{ fontSize: 17, color: "#6a6960" }}
              aria-hidden="true"
            />
            Connect to Superset
          </span>
          <button className="btn btn-icon" onClick={onClose}>
            <i
              className="ti ti-x"
              aria-hidden="true"
              style={{ fontSize: 15 }}
            />
          </button>
        </div>

        <div className="modal-body">
          {/* Auth mode tabs */}
          <div
            style={{
              display: "flex",
              gap: 4,
              marginBottom: 18,
              background: "#eeede8",
              borderRadius: 8,
              padding: 3,
            }}
          >
            {[
              ["credentials", "ti-user", "Username / Password"],
              ["token", "ti-key", "API Token"],
            ].map(([mode, icon, label]) => (
              <button
                key={mode}
                onClick={() => setAuthMode(mode)}
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  padding: "6px 0",
                  border: "none",
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 500,
                  cursor: "pointer",
                  fontFamily: "DM Sans, sans-serif",
                  background: authMode === mode ? "#fff" : "transparent",
                  color: authMode === mode ? "#18170f" : "#6a6960",
                  boxShadow:
                    authMode === mode ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                  transition: "all 0.15s",
                }}
              >
                <i
                  className={`ti ${icon}`}
                  style={{ fontSize: 13 }}
                  aria-hidden="true"
                />
                {label}
              </button>
            ))}
          </div>

          <div className="form-group">
            <label className="form-label">Superset URL</label>
            <input
              className="form-input"
              placeholder="https://your-superset.example.com"
              value={form.url}
              onChange={set("url")}
            />
          </div>

          {authMode === "credentials" ? (
            <>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  className="form-input"
                  placeholder="admin"
                  value={form.username}
                  onChange={set("username")}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  className="form-input"
                  type="password"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={set("password")}
                />
              </div>
            </>
          ) : (
            <div className="form-group">
              <label className="form-label">Bearer Token</label>
              <input
                className="form-input"
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                value={form.token}
                onChange={set("token")}
              />
            </div>
          )}

          {error && (
            <div
              style={{
                background: "#FAECE7",
                color: "#712B13",
                border: "1px solid #F5C4B3",
                borderRadius: 8,
                padding: "9px 12px",
                fontSize: 12,
                marginTop: 4,
              }}
            >
              <i
                className="ti ti-alert-circle"
                style={{ marginRight: 6 }}
                aria-hidden="true"
              />
              {error}
            </div>
          )}

          <p
            style={{
              fontSize: 11,
              color: "#a5a49c",
              marginTop: 14,
              lineHeight: 1.5,
            }}
          >
            Your credentials are used only to fetch chart metadata from
            Superset's API and are not stored anywhere.
          </p>
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleConnect}
            disabled={loading}
          >
            {loading ? (
              <>
                <i
                  className="ti ti-loader-2"
                  style={{
                    animation: "spin 1s linear infinite",
                    display: "inline-block",
                  }}
                  aria-hidden="true"
                />{" "}
                Connecting…
              </>
            ) : (
              <>
                <i className="ti ti-plug-connected" aria-hidden="true" />{" "}
                Connect
              </>
            )}
          </button>
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
