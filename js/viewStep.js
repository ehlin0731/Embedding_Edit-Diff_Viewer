// Written with assistance from Claude (Anthropic).

function createStep(root, ctx) {
  const { nodes, states, Bf, n, K, eps0, sigma, groupColor, bus } = ctx;
  const el = d3.select(root);

  const title = el.append("div").attr("class", "titleline");
  const chip = title.append("i").attr("class", "chip");
  const ttxt = title.append("span");
  const reset = title.append("button").text("reset zoom");
  const wrap = el.append("div").attr("class", "grow");
  const svg = wrap.append("svg");
  const clip = svg.append("defs").append("clipPath").attr("id", "afterClip").append("path");
  const L = {};
  ["done", "pendB", "pendA", "bg", "hulls", "before", "after", "target", "paths", "axis", "mini"].forEach(k => L[k] = svg.append("g"));

  const ctl = el.append("div").attr("class", "controls");
  const play = ctl.append("button").attr("title", "replay this step (before → after)").text("▶ play");
  const prev = ctl.append("button").attr("title", "previous step (←)").text("‹");
  const steps = ctl.append("div").attr("class", "steps");
  const next = ctl.append("button").attr("title", "next step (→)").text("›");
  const stepLab = ctl.append("span").style("min-width", "70px");
  const go = j => { if (j >= 0 && j < K) bus.call("select", null, j); };
  steps.selectAll("div").data(d3.range(K)).join("div").attr("class", "seg")
    .attr("title", j => `step ${j + 1}: group #${j}`).on("click", (e, j) => go(j));
  prev.on("click", () => go(ctx.sel - 1));
  next.on("click", () => go(ctx.sel + 1));
  d3.select(window).on("keydown.step", e => {
    if (e.target.tagName === "INPUT") return;
    if (e.key === "ArrowLeft") go(ctx.sel - 1); else if (e.key === "ArrowRight") go(ctx.sel + 1);
  });
  const lg = el.append("div").attr("class", "legend");
  const sw = h => `<i style="display:inline-block;width:14px;height:0;border-top:${h};margin-right:3px;vertical-align:middle"></i>`;
  const dot = css => `<i class="dot" style="${css};margin-right:3px"></i>`;
  [dot(`background:${C.done}`) + "matched",
   dot(`border:1.2px solid ${C.A};background:#fff`) + dot(`background:${C.A};opacity:.5`) + "A before / after",
   dot(`background:${C.B}`) + "B target",
   dot(`background:${C.A};opacity:.3`) + dot(`background:${C.B};opacity:.3`) + "faint = not yet matched",
   `<span style="color:${C.A}">⌒→</span> representative path (8 points on the group outline)`,
   sw(`1px dashed ${C.A}`) + "/ ▭ group outline before / after",
   dot(`background:${C.A};opacity:.5;border:1.2px solid ${C.ink}`) + "still off after this step",
   sw(`2px dashed ${C.dark}`) + "mirror axis", "▢ size change", "⫽ shear"].forEach(h => lg.append("span").html(h));

  let W = 0, H = 0, x0 = null, y0 = null, zt = d3.zoomIdentity, anim = null, timer = null;
  let vtimer = null, target = null;
  const zoom = d3.zoom().scaleExtent([0.5, 40]).on("zoom", e => {
    if (e.sourceEvent && vtimer) stopFly();          // 사용자가 직접 줌/팬하면 이동 중단
    zt = e.transform; draw();
  });
  svg.call(zoom);
  reset.on("click", () => { stopAnim(); svg.call(zoom.transform, d3.zoomIdentity); });
  play.on("click", () => { if (timer) stopAnim(); else startAnim(); });

  function setBase() {
    const r = svg.node().getBoundingClientRect(); W = r.width; H = r.height;
    const j = ctx.sel, nd = nodes[j], S = states[j], S2 = states[j + 1];
    const parent = nd.parent < 0 ? nd : nodes[nd.parent];
    const xs = [], ys = [];
    for (const i of parent.members) for (const T of [S, S2, Bf]) { xs.push(T[2 * i]); ys.push(T[2 * i + 1]); }
    const ex = d3.extent(xs), ey = d3.extent(ys);
    const cx = (ex[0] + ex[1]) / 2, cy = (ey[0] + ey[1]) / 2;
    const sc = Math.min(W / ((ex[1] - ex[0]) * 1.2 || 1), H / ((ey[1] - ey[0]) * 1.2 || 1));
    target = [cx, cy, W / sc];
    applyView(...target);
  }
  function applyView(cx, cy, w) {
    const h = w * H / W;
    x0 = d3.scaleLinear().domain([cx - w / 2, cx + w / 2]).range([0, W]);
    y0 = d3.scaleLinear().domain([cy - h / 2, cy + h / 2]).range([H, 0]);
  }
  // 현재 화면(줌 포함)의 중심·폭
  function currentView() {
    const dx = zt.rescaleX(x0).domain(), dy = zt.rescaleY(y0).domain();
    return [(dx[0] + dx[1]) / 2, (dy[0] + dy[1]) / 2, dx[1] - dx[0]];
  }
  function stopFly() { if (vtimer) vtimer.stop(); vtimer = null; }
  // 이전 화면 → 새 범위로 줌아웃 후 줌인(van Wijk)하며 이동
  function fly(from) {
    stopFly();
    const interp = d3.interpolateZoom(from, target), dur = Math.min(1100, Math.max(500, interp.duration * 0.6));
    const t0 = performance.now();
    vtimer = d3.timer(() => {
      const t = Math.min(1, (performance.now() - t0) / dur);
      applyView(...(t >= 1 ? target : interp(d3.easeCubicInOut(t))));
      zt = d3.zoomIdentity; svg.call(zoom.transform, d3.zoomIdentity);
      if (t >= 1) stopFly();
    });
  }

  function stopAnim() { if (timer) timer.stop(); timer = null; anim = null; play.text("▶ play"); draw(); }
  function startAnim() {
    play.text("■ stop");
    const t0 = performance.now(), dur = 800;
    timer = d3.timer(() => {
      const t = (performance.now() - t0) / dur;
      if (t >= 1) { stopAnim(); return; }
      anim = d3.easeCubicInOut(t); draw();
    });
  }

  function draw() {
    if (!x0) return;
    const j = ctx.sel, nd = nodes[j], S = states[j], S2 = states[j + 1], mem = new Set(nd.members);
    const th = nd.theta, c = nd.center, members = nd.members;
    const x = zt.rescaleX(x0), y = zt.rescaleY(y0);
    const P = (T, i) => [x(T[2 * i]), y(T[2 * i + 1])];
    const Q = p => [x(p[0]), y(p[1])];
    const dist = (T, i) => Math.hypot(T[2 * i] - Bf[2 * i], T[2 * i + 1] - Bf[2 * i + 1]);
    const others = d3.range(n).filter(i => !mem.has(i));
    const matched = others.filter(i => dist(S, i) < eps0);
    const pending = others.filter(i => dist(S, i) >= eps0);
    const ops = opsUsed(th, sigma);
    const stillSet = new Set(members.filter(i => dist(S2, i) >= eps0));

    const afterPos = i => {
      if (anim == null) return P(S2, i);
      const p = [S[2 * i], S[2 * i + 1]];
      if (th.f) { const q = transform(th, p, c); return Q([p[0] + (q[0] - p[0]) * anim, p[1] + (q[1] - p[1]) * anim]); }
      return Q(pathPoint(th, p, c, anim));
    };

    const cs = (g, data, f) => g.selectAll("circle").data(data).join("circle").call(f);
    cs(L.done, matched, s => s.attr("cx", i => P(S, i)[0]).attr("cy", i => P(S, i)[1]).attr("r", 2).attr("fill", C.done));
    cs(L.pendB, pending, s => s.attr("cx", i => P(Bf, i)[0]).attr("cy", i => P(Bf, i)[1]).attr("r", 2.2).attr("fill", C.B).attr("opacity", 0.3));
    cs(L.pendA, pending, s => s.attr("cx", i => P(S, i)[0]).attr("cy", i => P(S, i)[1]).attr("r", 2.2).attr("fill", C.A).attr("opacity", 0.3));

    // 윤곽, 변형 배경
    const bef = hullOf(members.map(i => P(S, i))), aft = hullOf(members.map(i => P(S2, i)));
    const befP = bef && padHull(bef, 6), aftP = aft && padHull(aft, 6);
    L.bg.selectAll("*").remove(); L.hulls.selectAll("*").remove();
    if ((ops.includes("scale") || ops.includes("shear")) && aftP) {
      const rg = hullOf(members.map(i => Q(rigid(th, [S[2 * i], S[2 * i + 1]], c))));
      if (rg) L.bg.append("path").attr("d", polyPath(padHull(rg, 6))).attr("fill", "none").attr("stroke", C.dark).attr("stroke-dasharray", "4 3");
      L.bg.append("path").attr("d", polyPath(aftP)).attr("fill", C.mid).attr("opacity", 0.12);
      if (ops.includes("shear") && members.length > 1) {
        clip.attr("d", polyPath(aftP));
        const sx = d3.deviation(members, i => S[2 * i]) || 1, sy = d3.deviation(members, i => S[2 * i + 1]) || 1;
        const M = matM(th.phi, th.u, th.a, th.k, th.f), gl = L.bg.append("g").attr("clip-path", "url(#afterClip)");
        for (let u = -3 * sx; u <= 3 * sx + 1e-9; u += 0.25 * sx) {
          const e = [[u, -4 * sy], [u, 4 * sy]].map(([a, b]) =>
            Q([M[0][0] * a + M[0][1] * b + c[0] + th.tx, M[1][0] * a + M[1][1] * b + c[1] + th.ty]));
          gl.append("path").attr("d", `M${e[0]}L${e[1]}`).attr("stroke", C.dark).attr("stroke-width", 3).attr("opacity", 0.25);
        }
      }
    }
    if (befP) L.hulls.append("path").attr("d", polyPath(befP)).attr("fill", "none").attr("stroke", C.A).attr("opacity", 0.5).attr("stroke-dasharray", "3 3");
    if (aftP) L.hulls.append("path").attr("d", polyPath(aftP)).attr("fill", C.A).attr("fill-opacity", 0.08).attr("stroke", C.A).attr("stroke-opacity", 0.7);

    // 지금 맞추는 중: A 전, A 후(남는 어긋남 = 테두리), B 목표
    cs(L.before, members, s => s.attr("cx", i => P(S, i)[0]).attr("cy", i => P(S, i)[1]).attr("r", 3)
      .attr("fill", "none").attr("stroke", C.A).attr("stroke-width", 1.2).attr("stroke-opacity", 0.4));
    cs(L.after, members, s => s.attr("cx", i => afterPos(i)[0]).attr("cy", i => afterPos(i)[1])
      .attr("r", i => anim == null && stillSet.has(i) ? 3.4 : 3).attr("fill", C.A).attr("fill-opacity", 0.5)
      .attr("stroke", i => anim == null && stillSet.has(i) ? C.ink : null).attr("stroke-width", 1.2));
    cs(L.target, members, s => s.attr("cx", i => P(Bf, i)[0]).attr("cy", i => P(Bf, i)[1]).attr("r", 2).attr("fill", C.B).attr("opacity", 0.9));

    // 대표 경로 8개
    L.paths.selectAll("*").remove(); L.axis.selectAll("*").remove();
    for (const p of repPoints(members.map(i => [S[2 * i], S[2 * i + 1]]), 8)) {
      const pts = th.f ? [Q(p), Q(transform(th, p, c))] : d3.range(17).map(k => Q(pathPoint(th, p, c, k / 16)));
      L.paths.append("path").attr("d", "M" + pts.map(q => q.join(",")).join("L")).attr("fill", "none")
        .attr("stroke", C.A).attr("stroke-width", 1.3).attr("opacity", 0.7);
      const e = pts[pts.length - 1], s = pts[Math.max(0, pts.length - 3)];
      if (Math.hypot(e[0] - s[0], e[1] - s[1]) > 0.5)
        L.paths.append("path").attr("d", "M0,0L-6,-3L-6,3Z").attr("fill", C.A).attr("opacity", 0.8)
          .attr("transform", `translate(${e[0]},${e[1]}) rotate(${Math.atan2(e[1] - s[1], e[0] - s[0]) * 180 / Math.PI})`);
    }
    if (th.f) {
      const ctr = [c[0] + th.tx, c[1] + th.ty], d = [Math.cos(th.phi / 2), Math.sin(th.phi / 2)];
      const ap = members.map(i => [S2[2 * i], S2[2 * i + 1]]);
      const ex = d3.extent(ap, p => p[0]), ey = d3.extent(ap, p => p[1]);
      const dia = Math.hypot(ex[1] - ex[0], ey[1] - ey[0]) * 1.3;
      const a = Q([ctr[0] - d[0] * dia / 2, ctr[1] - d[1] * dia / 2]), b = Q([ctr[0] + d[0] * dia / 2, ctr[1] + d[1] * dia / 2]);
      L.axis.append("path").attr("d", `M${a}L${b}`).attr("stroke", C.dark).attr("stroke-width", 2).attr("stroke-dasharray", "6 4");
    }

    // 미니맵
    L.mini.selectAll("*").remove();
    const mw = 74, mh = 66, mx = W - mw - 8, my = 8;
    const xs = [], ys = [];
    for (let i = 0; i < n; i++) { xs.push(S2[2 * i]); ys.push(S2[2 * i + 1]); }
    const ex = d3.extent(xs), ey = d3.extent(ys);
    const msc = Math.min((mw - 6) / (ex[1] - ex[0]), (mh - 6) / (ey[1] - ey[0]));
    const mX = v => mx + mw / 2 + (v - (ex[0] + ex[1]) / 2) * msc, mY = v => my + mh / 2 - (v - (ey[0] + ey[1]) / 2) * msc;
    L.mini.append("rect").attr("x", mx).attr("y", my).attr("width", mw).attr("height", mh).attr("fill", "#fff").attr("stroke", C.line);
    for (let i = 0; i < n; i += 2) L.mini.append("circle").attr("cx", mX(xs[i])).attr("cy", mY(ys[i])).attr("r", 0.9).attr("fill", C.gray);
    const [vx0, vx1] = x.domain().map(mX), [vy1, vy0] = y.domain().map(mY);
    const cl = (v, a, b) => Math.max(a, Math.min(b, v));
    const rx0 = cl(vx0, mx, mx + mw), rx1 = cl(vx1, mx, mx + mw), ry0 = cl(vy0, my, my + mh), ry1 = cl(vy1, my, my + mh);
    L.mini.append("rect").attr("x", rx0).attr("y", ry0).attr("width", Math.max(1, rx1 - rx0)).attr("height", Math.max(1, ry1 - ry0))
      .attr("fill", "none").attr("stroke", C.ink);

    chip.style("background", groupColor(j));
    ttxt.html(`<b>group #${j}</b> · ${nd.size} points · ops: ${ops.length ? ops.join(", ") : "none"} · ${stillSet.size} still off`);
    steps.selectAll(".seg").style("background", k => k === j ? groupColor(j) : k < j ? C.mid : "#fff")
      .classed("cur", k => k === j);
    prev.property("disabled", j === 0); next.property("disabled", j === K - 1);
    stepLab.text(`step ${j + 1} / ${K}`);
  }

  return {
    update() {
      stopAnim(); stopFly();
      const from = x0 ? currentView() : null;
      setBase();
      zt = d3.zoomIdentity; svg.call(zoom.transform, d3.zoomIdentity); draw();
      if (from) { applyView(...from); draw(); fly(from); }   // 점프 대신 이전 화면에서 이어서 이동
    },
    resize() { stopFly(); setBase(); draw(); },
    hover() {},
  };
}
