import axios from "axios";

// ── Axios client ──────────────────────────────────────────────────────────────

export function createApiClient(baseUrl, token) {
  const client = axios.create({
    baseURL: baseUrl.replace(/\/$/, ""),
    timeout: 20000,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  client.interceptors.response.use(
    (r) => r,
    (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.message ||
        err.message ||
        "Unknown error";
      return Promise.reject(new Error(msg));
    },
  );
  return client;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export async function loginSuperset(baseUrl, username, password) {
  const res = await axios.post(
    `${baseUrl.replace(/\/$/, "")}/api/v1/security/login`,
    { username, password, provider: "db", refresh: true },
    { timeout: 12000 },
  );
  return res.data.access_token;
}

// ── Chart list (sidebar) ──────────────────────────────────────────────────────

export async function fetchAllCharts(client) {
  const pageSize = 100;
  let page = 0,
    all = [];
  while (true) {
    const res = await client.get("/api/v1/chart/", {
      params: {
        q: JSON.stringify({
          page,
          page_size: pageSize,
          order_column: "slice_name",
          order_direction: "asc",
          filters: [],
        }),
      },
    });
    const { result, count } = res.data;
    all = all.concat(result);
    if (all.length >= count || result.length < pageSize) break;
    page++;
  }
  return all.map(normalizeChart);
}

// ── Live chart data (called when card is dropped) ─────────────────────────────
//
// Superset API:
//   GET  /api/v1/chart/<id>          → full chart detail incl. form_data / params
//   POST /api/v1/chart/data          → actual query result rows + columns
//
// We fetch both and return a merged object the card can render from.

export async function fetchChartLiveData(client, chartId) {
  // 1. Get chart detail (saved config, datasource, owners, etc.)
  const detailRes = await client.get(`/api/v1/chart/${chartId}`);
  const detail = detailRes.data.result;

  // 2. Build the exact POST body and store it so the export can replay it
  const queryBody = buildChartDataPayload(detail);

  const dataRes = await client.post("/api/v1/chart/data", queryBody);
  const qResult = dataRes.data.result?.[0] ?? {};

  // Parse form_data for return object
  const rawParams = detail.params;
  const formData = rawParams
    ? typeof rawParams === "string"
      ? JSON.parse(rawParams)
      : rawParams
    : {};

  return {
    // ── raw query output ──
    rows: qResult.data ?? [],
    columns: qResult.colnames ?? [],
    coltypes: qResult.coltypes ?? [],
    rowcount: qResult.rowcount ?? qResult.data?.length ?? 0,

    // ── chart identity ──
    chart_id: detail.id,
    slice_name: detail.slice_name,
    viz_type: detail.viz_type,
    description: detail.description,

    // ── datasource ──
    datasource_id: detail.datasource_id,
    datasource_type: detail.datasource_type,
    datasource_name: detail.datasource_name_text,

    // ── full saved config (form_data) ──
    form_data: formData,

    // ── exact POST body used — stored so buildExportPayload can include it ──
    _query_context: queryBody,

    // ── owners & meta ──
    owners: detail.owners,
    changed_on: detail.changed_on_humanized,
  };
}

function buildChartDataPayload(chart) {
  const queryContext = JSON.parse(chart.query_context);

  const query = queryContext.queries?.[0] || {};

  return {
    datasource: queryContext.datasource,
    force: queryContext.force ?? false,
    queries: [
      {
        ...query, // Spread all query fields
        // Ensure required fields are present
        filters: query.filters || [],
        columns: query.columns || [],
        metrics: query.metrics || [],
        annotation_layers: query.annotation_layers || [],
        url_params: query.url_params || {},
        custom_params: query.custom_params || {},
        custom_form_data: query.custom_form_data || {},
      },
    ],
    result_format: queryContext.result_format || "json",
    result_type: queryContext.result_type || "full",
  };
}

// ── Export payload ────────────────────────────────────────────────────────────
// Produces everything another UI needs to reconstruct & re-render the layout.

export function buildExportPayload(cards, gridPx = 20, connection = null) {
  const canvasW = cards.length ? Math.max(...cards.map((c) => c.x + c.w)) : 0;
  const canvasH = cards.length ? Math.max(...cards.map((c) => c.y + c.h)) : 0;

  return {
    version: "3.0",
    exported_at: new Date().toISOString(),
    grid_px: gridPx,
    canvas_width: canvasW,
    canvas_height: canvasH,

    // ── Connection info so the viewer page knows where to re-fetch ──
    // token is intentionally omitted — user must re-auth on the viewer
    superset_url: connection?.baseUrl ?? null,

    charts: cards.map((card, idx) => {
      const fd = card.chart.params ?? {};

      // Reconstruct the exact POST body for /api/v1/chart/data
      // so the viewer can re-call the same query without needing /api/v1/chart/:id first
      const query_context = card.chart._query_context ?? null;

      return {
        // ── identity ──
        order: idx,
        card_id: card.id,
        chart_id: card.chart.id ?? null,
        slice_id: card.chart.slice_id ?? null,
        slice_name: card.chart.slice_name,
        description: card.chart.description ?? null,

        // ── chart type / render hint ──
        viz_type: card.chart.viz_type,
        draw: card.chart.draw,
        icon: card.chart.icon ?? null,
        color: card.chart.color ?? null,
        ic: card.chart.ic ?? null,

        // ── datasource ──
        datasource_id: card.chart.datasource_id ?? null,
        datasource_type: card.chart.datasource_type ?? null,
        datasource_name: card.chart.datasource_name ?? null,

        // ── form_data: full Superset saved config ──
        form_data: {
          slice_id: card.chart.id ?? null,
          viz_type: card.chart.viz_type,
          datasource: card.chart.datasource_id
            ? `${card.chart.datasource_id}__${card.chart.datasource_type}`
            : null,
          metrics: fd.metrics ?? [],
          groupby: fd.groupby ?? [],
          columns: fd.columns ?? [],
          time_range: fd.time_range ?? "No filter",
          granularity_sqla: fd.granularity_sqla ?? null,
          time_grain_sqla: fd.time_grain_sqla ?? null,
          adhoc_filters: fd.adhoc_filters ?? [],
          x_axis: fd.x_axis ?? null,
          x_axis_label: fd.x_axis_label ?? null,
          y_axis_label: fd.y_axis_label ?? null,
          color_scheme: fd.color_scheme ?? null,
          show_legend: fd.show_legend ?? null,
          row_limit: fd.row_limit ?? null,
          ...fd,
        },

        // ── exact POST body for POST /api/v1/chart/data ──
        // Viewer page passes this directly to re-fetch the same data
        query_context: query_context,

        // ── pixel layout (absolute px positions on canvas) ──
        layout: {
          x: Math.round(card.x),
          y: Math.round(card.y),
          w: Math.round(card.w),
          h: Math.round(card.h),
        },

        // ── grid-unit layout ──
        grid: {
          col: Math.round(card.x / gridPx),
          row: Math.round(card.y / gridPx),
          col_span: Math.round(card.w / gridPx),
          row_span: Math.round(card.h / gridPx),
        },

        // ── cached live data from the builder session ──
        live_data_snapshot: card.liveData
          ? {
              rowcount: card.liveData.rowcount,
              columns: card.liveData.columns,
              coltypes: card.liveData.coltypes,
              sample_rows: card.liveData.rows?.slice(0, 5) ?? [],
            }
          : null,
      };
    }),
  };
}

// ── Re-fetch a single chart using the query_context from the export payload ──
// Used by the DashboardViewer page to replay the exact same API call
export async function fetchChartByQueryContext(client, queryContext) {
  const dataRes = await client.post("/api/v1/chart/data", queryContext);
  const qResult = dataRes.data.result?.[0] ?? {};
  return {
    rows:     qResult.data      ?? [],
    columns:  qResult.colnames  ?? [],
    coltypes: qResult.coltypes  ?? [],
    rowcount: qResult.rowcount  ?? qResult.data?.length ?? 0,
  };
}

// ── Chart normaliser ──────────────────────────────────────────────────────────

function normalizeChart(raw) {
  const viz = raw.viz_type;
  return {
    id: raw.slice_id || raw.id, // Prefer slice_id if available
    slice_id: raw.slice_id || raw.id,
    chart_id: raw.id, // Keep original id as chart_id
    slice_name: raw.slice_name || `Chart ${raw.id}`,
    viz_type: viz,
    draw: mapVizType(viz),
    cat: categorize(viz),
    icon: getIcon(viz),
    color: getColor(viz),
    ic: getIconColor(viz),
    datasource_id: raw.datasource_id,
    datasource_type: raw.datasource_type,
    datasource_name: raw.datasource_name_text,
    params: raw.params
      ? typeof raw.params === "string"
        ? JSON.parse(raw.params)
        : raw.params
      : {},
    description: raw.description,
    thumbnail_url: raw.thumbnail_url,
    url: raw.url,
    changed_on_humanized: raw.changed_on_humanized,
    owners: raw.owners,
  };
}

function mapVizType(v) {
  const m = {
    bar: "bar",
    dist_bar: "bar",
    horizontal_bar: "bar",
    line: "line",
    dual_line: "line",
    area: "area",
    pie: "pie",
    donut: "donut",
    big_number: "bignumber",
    big_number_total: "bignumber",
    table: "table",
    pivot_table: "pivottable",
    pivot_table_v2: "pivottable",
    scatter: "scatter",
    bubble: "bubble",
    heatmap: "heatmap",
    box_plot: "boxplot",
    histogram: "bar",
    treemap: "treemap",
    treemap_v2: "treemap",
    sunburst: "sunburst",
    sunburst_v2: "sunburst",
    funnel: "funnel",
    waterfall: "waterfall",
    radar: "radar",
    cal_heatmap: "calendar",
    horizon: "horizon",
    nightingale: "nightingale",
    sankey: "sankey",
    chord: "chord",
    force: "force",
    graph_chart: "force",
    directed_force: "force",
    partition: "partition",
    word_cloud: "wordcloud",
    gauge_chart: "gauge",
    bullet: "bullet",
    country_map: "geomap",
    world_map: "geomap",
    deck_geojson: "geomap",
    mapbox: "mapbox",
    deck_scatter: "deckscatter",
    mixed_timeseries: "mixed",
    echarts_timeseries_bar: "bar",
    echarts_timeseries_line: "line",
    echarts_timeseries_area: "area",
    echarts_timeseries_scatter: "scatter",
    echarts_timeseries_smooth: "line",
    echarts_timeseries_step: "line",
    echarts_area: "area",
    echarts_bar: "bar",
    echarts_pie: "pie",
    echarts_radar: "radar",
    echarts_funnel: "funnel",
    echarts_mixed_timeseries: "mixed",
    echarts_waterfall: "waterfall",
    echarts_bubble_chart: "bubble",
    echarts_box_plot: "boxplot",
    paired_ttest: "pairedbar",
    parallel_coordinates: "parallel",
    event_flow: "eventflow",
    violin: "violin",
  };
  return m[v] || "bar";
}

function categorize(v) {
  if (!v) return "other";
  if (
    [
      "bar",
      "line",
      "area",
      "pie",
      "donut",
      "big_number",
      "big_number_total",
      "table",
      "pivot_table",
      "pivot_table_v2",
      "scatter",
      "echarts_bar",
      "echarts_pie",
      "echarts_timeseries_bar",
      "echarts_timeseries_line",
    ].includes(v)
  )
    return "popular";
  if (
    v.includes("timeseries") ||
    [
      "cal_heatmap",
      "horizon",
      "mixed_timeseries",
      "echarts_mixed_timeseries",
      "echarts_timeseries_smooth",
      "echarts_timeseries_step",
      "echarts_area",
    ].includes(v)
  )
    return "time";
  if (
    [
      "funnel",
      "treemap",
      "treemap_v2",
      "sunburst",
      "sunburst_v2",
      "nightingale",
      "partition",
    ].includes(v)
  )
    return "part";
  if (
    ["waterfall", "radar", "echarts_radar", "paired_ttest", "bullet"].includes(
      v,
    )
  )
    return "comparison";
  if (
    [
      "heatmap",
      "box_plot",
      "echarts_box_plot",
      "histogram",
      "violin",
      "bubble",
      "echarts_bubble_chart",
      "parallel_coordinates",
    ].includes(v)
  )
    return "distribution";
  if (
    [
      "sankey",
      "chord",
      "force",
      "graph_chart",
      "directed_force",
      "event_flow",
    ].includes(v)
  )
    return "flow";
  if (
    [
      "country_map",
      "world_map",
      "mapbox",
      "deck_scatter",
      "deck_geojson",
    ].includes(v)
  )
    return "geo";
  return "other";
}

function getIcon(v) {
  if (!v) return "ti-chart-bar";
  if (
    v.includes("bar") ||
    v === "dist_bar" ||
    v === "histogram" ||
    v.includes("waterfall")
  )
    return "ti-chart-bar";
  if (
    v.includes("line") ||
    v.includes("area") ||
    v.includes("timeseries") ||
    v === "horizon"
  )
    return "ti-chart-line";
  if (v === "pie" || v === "echarts_pie") return "ti-chart-pie";
  if (v === "donut") return "ti-chart-donut";
  if (v.includes("big_number")) return "ti-trending-up";
  if (v === "table" || v.includes("pivot_table")) return "ti-table";
  if (v.includes("scatter") || v === "bubble" || v === "echarts_bubble_chart")
    return "ti-chart-dots";
  if (v === "heatmap" || v === "cal_heatmap") return "ti-border-all";
  if (v.includes("treemap")) return "ti-layout";
  if (v.includes("funnel")) return "ti-filter";
  if (v === "radar" || v === "echarts_radar" || v === "nightingale")
    return "ti-chart-radar";
  if (v.includes("map") || v.includes("deck") || v === "mapbox")
    return "ti-map";
  if (v === "sankey") return "ti-arrows-split-2";
  if (v === "chord") return "ti-vector";
  if (v.includes("force") || v === "graph_chart") return "ti-topology-star";
  if (v === "word_cloud") return "ti-message-language";
  if (v === "gauge_chart") return "ti-gauge";
  if (v.includes("sunburst")) return "ti-circle";
  if (v === "parallel_coordinates") return "ti-arrows-horizontal";
  return "ti-chart-bar";
}

const CAT_COLORS = {
  popular: { bg: "#E6F1FB", ic: "#185FA5" },
  time: { bg: "#EAF3DE", ic: "#3B6D11" },
  part: { bg: "#FAEEDA", ic: "#854F0B" },
  comparison: { bg: "#E6F1FB", ic: "#185FA5" },
  distribution: { bg: "#FAECE7", ic: "#993C1D" },
  flow: { bg: "#E1F5EE", ic: "#0F6E56" },
  geo: { bg: "#E1F5EE", ic: "#0F6E56" },
  other: { bg: "#EEEDFE", ic: "#3C3489" },
};
function getColor(v) {
  return CAT_COLORS[categorize(v)]?.bg ?? "#EEEDFE";
}
function getIconColor(v) {
  return CAT_COLORS[categorize(v)]?.ic ?? "#3C3489";
}
