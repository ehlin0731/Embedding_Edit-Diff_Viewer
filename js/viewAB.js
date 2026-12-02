// Written with assistance from Claude (Anthropic).

function createAB(root, ctx) {
  const { script, nodes, n, groupColor, bus } = ctx;
  const el = d3.select(root);
  const pc = script.point_cost, label = script.label;
  const pct = x => Math.round(100 * x / n) + "%";

  // ---- 요약
  const sum = el.append("div").attr("class", "sum");
  sum.append("div").html(`<span class="big">D ${script.D.toFixed(1)}</span><span class="sub">groups ${script.n_groups} · moved alone ${script.n_indiv}</span>`);
  const bars = (parts, fmt) => {
    const t = d3.sum(parts, p => p.v) || 1;
    const b = sum.append("div").attr("class", "bar");
    parts.forEach(p => b.append("div").style("width", (100 * p.v / t) + "%").style("background", p.c));
    const l = sum.append("div").attr("class", "barleg");
    parts.forEach(p => l.append("span").html(`<i class="dot" style="background:${p.c}"></i>${p.name} ${fmt(p.v)}`));
  };
  bars([{ name: "split", v: script.cost_split, c: "#BAB0AB" }, { name: "operations", v: script.cost_ops, c: C.mid },
        { name: "residual", v: script.cost_resid, c: C.ink }], v => v.toFixed(1));
  let g0 = 0, g1 = 0, g2 = 0;
  for (let i = 0; i < n; i++) { if (pc[i] >= 1) g2++; else if (label[i] === 0) g0++; else g1++; }
  bars([{ name: "global (root)", v: g0, c: "#BAB0AB" }, { name: "group edit", v: g1, c: C.mid },
        { name: "moved alone", v: g2, c: C.ink }], pct);

  // ---- 산점도 2개
  const scat = el.append("div").attr("class", "scat");
  const sides = [["A", ctx.A, script.a_name], ["B", ctx.B, script.b_name]].map(([k, P, name]) => {
    const box = scat.append("div");
    box.append("div").attr("class", "t").text(`${k} · ${name}`);
    const svg = box.append("svg");
    const g = svg.append("g");
    const hull = g.append("path").attr("fill", "none").attr("stroke", C.ink).attr("stroke-dasharray", "3 3");
    const circ = g.selectAll("circle").data(d3.range(n)).join("circle")
      .attr("r", i => pc[i] >= 1 ? 3 : 2.2).attr("fill", i => groupColor(label[i]))
      .attr("stroke", i => pc[i] >= 1 ? C.ink : null).attr("stroke-width", 1)
      .on("mouseenter", (e, i) => bus.call("hoverGroup", null, [label[i]]))
      .on("mouseleave", () => bus.call("hoverGroup", null, null));
    return { k, P, svg, hull, circ, x: null, y: null, bx: null, by: null };
  });
  let zt = d3.zoomIdentity, syncing = false;
  const zooms = sides.map(s => {
    const z = d3.zoom().scaleExtent([1, 30]).on("zoom", e => {
      zt = e.transform; place();
      if (!syncing) { syncing = true; sides.forEach(o => o !== s && o.svg.call(o.zoom.transform, zt)); syncing = false; }
    });
    s.zoom = z; s.svg.call(z); return z;
  });

  const legend = el.append("div").attr("class", "legend");

  function layout() {
    for (const s of sides) {
      const r = s.svg.node().getBoundingClientRect(), W = r.width, H = r.height;
      const ex = d3.extent(s.P, p => p[0]), ey = d3.extent(s.P, p => p[1]), pad = 8;
      const sc = Math.min((W - 2 * pad) / (ex[1] - ex[0]), (H - 2 * pad) / (ey[1] - ey[0]));
      const cx = (ex[0] + ex[1]) / 2, cy = (ey[0] + ey[1]) / 2;
      s.bx = d3.scaleLinear().domain([cx - W / 2 / sc, cx + W / 2 / sc]).range([0, W]);
      s.by = d3.scaleLinear().domain([cy - H / 2 / sc, cy + H / 2 / sc]).range([H, 0]);
      s.zoom.extent([[0, 0], [W, H]]).translateExtent([[0, 0], [W, H]]);
    }
    place();
  }
  function place() {
    for (const s of sides) {
      const x = zt.rescaleX(s.bx), y = zt.rescaleY(s.by);
      s.x = x; s.y = y;
      s.circ.attr("cx", i => x(s.P[i][0])).attr("cy", i => y(s.P[i][1]));
    }
    drawHull();
  }
  function drawHull() {
    const nd = nodes[ctx.sel];
    for (const s of sides) {
      const h = ctx.sel !== 0 ? hullOf(nd.members.map(i => [s.x(s.P[i][0]), s.y(s.P[i][1])])) : null;
      s.hull.attr("d", h ? polyPath(h) : null);
    }
  }
  function buildLegend() {
    legend.html("");
    const top = groupColor.top, inTop = new Set(top.map(d => d.id));
    const sub = id => nodes.filter(d => d.depth >= 1 && groupColor.branch(d.id) === id).map(d => d.id);
    const chip = (color, text, ids, click) => {
      const s = legend.append("span").attr("class", "lg" + (click != null ? " click" : ""))
        .on("mouseenter", () => ids && bus.call("hoverGroup", null, ids)).on("mouseleave", () => bus.call("hoverGroup", null, null));
      if (click != null) s.on("click", () => bus.call("select", null, click));
      s.html(`<i class="chip" style="background:${color}"></i>${text}`);
    };
    top.forEach((d, r) => chip(groupColor(d.id), `#${d.id} (${d.size})`, sub(d.id), d.id));
    const nSub = d3.sum(top, d => nodes.filter(m => m.depth >= 2 && groupColor.branch(m.id) === d.id).length);
    if (nSub) chip("#ddd", `+ ${nSub} sub-groups (lighter)`, null, null);
    const others = nodes.filter(d => d.id !== 0 && groupColor.rank(d.id) < 0);
    chip(C.gray, `root / others (${others.length} groups)`, others.map(d => d.id).concat(0), null);
    legend.append("span").attr("class", "lg").html(`<i class="dot" style="background:${C.gray};border:1px solid ${C.ink}"></i>moved alone (no group fits, cost 1 each)`);
  }
  buildLegend();

  layout();
  return {
    update() { drawHull(); },
    hover() {
      const h = ctx.hover ? new Set(ctx.hover) : null;
      sides.forEach(s => s.circ.attr("opacity", i => !h || h.has(label[i]) ? 1 : 0.15));
    },
    resize() { layout(); },
  };
}
