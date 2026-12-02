// Written with assistance from Claude (Anthropic).

const TW = 58, TH = 42, MAXSIB = 6;

function drawIcon(g, op, x, y) {
  const s = g.append("g").attr("transform", `translate(${x},${y})`).attr("fill", "none").attr("stroke", C.dark).attr("stroke-linecap", "round");
  if (op === "rotate") {
    s.append("path").attr("d", "M5,0 A5,5 0 1 1 0,-5").attr("stroke-width", 1.6);
    s.append("path").attr("d", "M-2.5,-7.5 L0,-5 L-2.5,-2.5").attr("stroke-width", 1.6);
  } else if (op === "move") {
    s.append("path").attr("d", "M-5,4 L5,-4").attr("stroke-width", 1.8);
    s.append("path").attr("d", "M1,-5 L5,-4 L3.5,0").attr("stroke-width", 1.8);
  } else if (op === "flip") {
    s.append("path").attr("d", "M0,-6 L0,6").attr("stroke-width", 2).attr("stroke-dasharray", "2 2");
    s.append("circle").attr("cx", -4).attr("r", 1).attr("fill", C.dark).attr("stroke", "none");
    s.append("circle").attr("cx", 4).attr("r", 1).attr("fill", C.dark).attr("stroke", "none");
  } else if (op === "scale") {
    s.append("rect").attr("x", -6).attr("y", -6).attr("width", 12).attr("height", 12).attr("fill", C.dark).attr("fill-opacity", 0.35).attr("stroke", "none");
    s.append("rect").attr("x", -3).attr("y", -3).attr("width", 6).attr("height", 6).attr("stroke-width", 1).attr("stroke-dasharray", "1.5 1.5");
  } else if (op === "shear") {
    [-4, 0, 4].forEach(dx => s.append("path").attr("d", `M${dx - 1.5},4 L${dx + 1.5},-4`).attr("stroke-width", 1.8));
  }
}

function createTree(root, ctx) {
  const { nodes, script, states, n, groupColor, bus, sigma } = ctx;
  const el = d3.select(root);
  const wrap = el.append("div").attr("class", "grow");
  const svg = wrap.append("svg");
  const gz = svg.append("g");
  const legend = el.append("div").attr("class", "legend");
  const expanded = new Set();

  // 썸네일: 고정 서브샘플 400점
  const sub = d3.shuffler(d3.randomLcg(7))(d3.range(n)).slice(0, Math.min(400, n));
  const allX = [], allY = [];
  for (let i = 0; i < n; i++) { allX.push(ctx.Af[2*i], ctx.Bf[2*i]); allY.push(ctx.Af[2*i+1], ctx.Bf[2*i+1]); }
  const ex = d3.extent(allX), ey = d3.extent(allY), m = 0.06;
  const sc = Math.min(TW * 2 * (1 - 2 * m) / (ex[1] - ex[0]), TH * 2 * (1 - 2 * m) / (ey[1] - ey[0]));
  const cx = (ex[0] + ex[1]) / 2, cy = (ey[0] + ey[1]) / 2;
  const thumbCache = new Map();
  function thumb(j) {
    if (thumbCache.has(j)) return thumbCache.get(j);
    const cv = document.createElement("canvas"); cv.width = TW * 2; cv.height = TH * 2;
    const c = cv.getContext("2d"), S = states[j + 1], mem = new Set(nodes[j].members);
    const draw = (i, color) => {
      c.fillStyle = color; c.beginPath();
      c.arc(TW + (S[2*i] - cx) * sc, TH - (S[2*i+1] - cy) * sc, 1.6 * 1.2, 0, 7); c.fill();
    };
    if (j === 0) sub.forEach(i => draw(i, "#BAB0AB"));
    else { sub.filter(i => !mem.has(i)).forEach(i => draw(i, C.done)); sub.filter(i => mem.has(i)).forEach(i => draw(i, groupColor(j))); }
    const u = cv.toDataURL(); thumbCache.set(j, u); return u;
  }

  const ancestors = j => { const a = []; for (let p = nodes[j].parent; p >= 0; p = nodes[p].parent) a.push(p); return a; };
  const maxNet = d3.max(nodes.filter(d => d.id !== 0), d => d.net) || 1;
  const paids = nodes.filter(d => d.id !== 0).map(d => d.paid);
  const wScale = paids.length && d3.max(paids) > d3.min(paids)
    ? d3.scaleLinear(d3.extent(paids), [1.5, 9]) : () => 4;
  const barW = d3.scaleLinear([0, maxNet], [0, TW]);

  const zoom = d3.zoom().scaleExtent([0.2, 3]).on("zoom", e => gz.attr("transform", e.transform));
  svg.call(zoom);
  let fitted = false;

  function build() {
    // 형제 > 6 이면 net 작은 것부터 "+k"로 접기
    const items = [];
    const walk = id => {
      items.push({ id, parent: nodes[id].parent });
      const kids = nodes.filter(d => d.parent === id);
      let keep = kids;
      if (kids.length > MAXSIB && !expanded.has(id)) {
        keep = [...kids].sort((a, b) => b.net - a.net).slice(0, MAXSIB);
        items.push({ id: "f" + id, parent: id, fold: kids.length - MAXSIB, of: id });
      }
      kids.filter(k => keep.includes(k)).forEach(k => walk(k.id));
    };
    walk(0);
    return d3.tree().nodeSize([80, 105])(d3.stratify().id(d => d.id).parentId(d => d.parent < 0 ? null : d.parent)(
      items.map(d => ({ ...d, parent: d.id === 0 ? null : d.parent }))));
  }

  function render() {
    const h = build(), N = h.descendants();
    const links = h.links();
    gz.selectAll("*").remove();
    // 간선
    const lg = gz.append("g");
    links.forEach(l => {
      const s = l.source, t = l.target, x1 = s.x, y1 = s.y + TH / 2 + 10, x2 = t.x, y2 = t.y - TH / 2 - 2, mid = (y1 + y2) / 2;
      const fold = t.data.fold;
      lg.append("path").attr("d", `M${x1},${y1}C${x1},${mid} ${x2},${mid} ${x2},${y2}`).attr("fill", "none")
        .attr("stroke", C.mid).attr("opacity", 0.5).attr("stroke-width", fold ? 1.5 : wScale(nodes[t.data.id].paid));
      if (fold) return;
      const ops = opsUsed(nodes[t.data.id].theta, sigma);
      if (!ops.length) return;
      const mx = (x1 + x2) / 2, my = mid;
      const ic = lg.append("g");
      ic.append("rect").attr("x", mx - ops.length * 8 - 1).attr("y", my - 9).attr("width", ops.length * 16 + 2).attr("height", 18).attr("rx", 9).attr("fill", "#fff");
      ops.forEach((op, k) => drawIcon(ic, op, mx + (k - (ops.length - 1) / 2) * 16, my));
    });
    // 노드
    const ng = gz.selectAll("g.node").data(N).join("g").attr("class", "node").attr("transform", d => `translate(${d.x},${d.y})`);
    ng.each(function (d) {
      const g = d3.select(this);
      if (d.data.fold) {
        g.append("circle").attr("r", 14).attr("fill", C.gray).style("cursor", "pointer");
        g.append("text").attr("text-anchor", "middle").attr("dy", "0.35em").attr("fill", "#fff").attr("font-weight", 700).attr("pointer-events", "none").text("+" + d.data.fold);
        g.on("click", () => { expanded.add(d.data.of); render(); });
        return;
      }
      const j = d.data.id, nd = nodes[j];
      g.style("cursor", "pointer");
      g.append("rect").attr("class", "frame").attr("x", -TW / 2).attr("y", -TH / 2).attr("width", TW).attr("height", TH).attr("rx", 5).attr("fill", "#fff");
      g.append("image").attr("href", thumb(j)).attr("x", -TW / 2).attr("y", -TH / 2).attr("width", TW).attr("height", TH);
      g.append("rect").attr("class", "ring").attr("x", -TW / 2).attr("y", -TH / 2).attr("width", TW).attr("height", TH).attr("rx", 5).attr("fill", "none");
      // net 막대
      g.append("rect").attr("x", -TW / 2).attr("y", TH / 2 + 4).attr("width", TW).attr("height", 6).attr("fill", "#fff").attr("stroke", C.line).attr("stroke-width", 0.5);
      const bw = j === 0 ? TW : Math.max(1.5, barW(Math.max(0, nd.net)));
      g.append("rect").attr("x", -TW / 2).attr("y", TH / 2 + 4).attr("width", bw).attr("height", 6).attr("fill", C.mid);
      if (j === 0) [TW / 2 - 9, TW / 2 - 14].forEach(x => g.append("path").attr("d", `M${x + 2},${TH / 2 + 4} L${x - 2},${TH / 2 + 10}`).attr("stroke", "#fff").attr("stroke-width", 1.5));
      g.on("click", () => bus.call("select", null, j))
       .on("mouseenter", e => { showNodeTip(e, nd, sigma); bus.call("hoverGroup", null, [j]); })
       .on("mousemove", moveTip)
       .on("mouseleave", () => { hideTip(); bus.call("hoverGroup", null, null); });
    });
    styleRings();
    if (!fitted) { fit(h); fitted = true; }
  }
  function fit(h) {
    const r = svg.node().getBoundingClientRect(), N = h.descendants();
    const x0 = d3.min(N, d => d.x) - 45, x1 = d3.max(N, d => d.x) + 45, y0 = -35, y1 = d3.max(N, d => d.y) + 45;
    const k = Math.min(r.width / (x1 - x0), r.height / (y1 - y0), 1.2);
    svg.call(zoom.transform, d3.zoomIdentity.translate((r.width - k * (x1 - x0)) / 2 - k * x0, (r.height - k * (y1 - y0)) / 2 - k * y0).scale(k));
  }
  function styleRings() {
    const hv = ctx.hover ? new Set(ctx.hover) : null;
    gz.selectAll("g.node").each(function (d) {
      if (d.data.fold) return;
      const j = d.data.id, g = d3.select(this);
      const sel = j === ctx.sel, hov = hv && hv.has(j);
      g.select("rect.ring").attr("stroke", sel ? C.ink : hov ? groupColor(j) : C.gray).attr("stroke-width", sel || hov ? 2 : 0.5);
      g.select("rect.frame").attr("stroke", "none");
    });
  }

  // 범례
  legend.append("span").html(`<b>edge width</b> = cost paid`);
  legend.append("span").html(`<b>bar</b> = net gain`);
  // 아이콘 + 이름을 항목별로 두어 좁은 폭(4:3 등)에서는 줄바꿈되며 겹치지 않게 한다
  ["rotate", "move", "flip", "scale / aspect", "shear"].forEach(name => {
    const item = legend.append("span").attr("class", "lg");
    const is = item.append("svg").attr("width", 18).attr("height", 18).style("flex", "none");
    drawIcon(is, name.split(" ")[0], 9, 9);
    item.append("span").text(name);
  });

  return {
    update() {
      [ctx.sel, ...ancestors(ctx.sel)].forEach(c => {
        const p = nodes[c].parent; if (p < 0) return;
        const kids = nodes.filter(d => d.parent === p);
        if (kids.length > MAXSIB && ![...kids].sort((a, b) => b.net - a.net).slice(0, MAXSIB).some(d => d.id === c)) expanded.add(p);
      });
      render();
    },
    hover() { styleRings(); },
    resize() { fitted = false; render(); },
  };
}
