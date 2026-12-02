// Written with assistance from Claude (Anthropic).
(function () {

const { A, B, script } = window.EMBEDDIFF;   // data/data.js (file:// 더블클릭에서도 동작)
const nodes = script.nodes, K = nodes.length, n = script.n;
const Af = Float64Array.from(A.flat()), Bf = Float64Array.from(B.flat());
const states = replay(Af, nodes);

// 확인: 재생 최종 상태와 B의 평균 거리 (ρ<1 점만)
{
  let s = 0, c = 0;
  for (let i = 0; i < n; i++) if (script.point_cost[i] < 1) {
    s += Math.hypot(states[K][2 * i] - Bf[2 * i], states[K][2 * i + 1] - Bf[2 * i + 1]); c++;
  }
  console.log(`replay check: mean |states[K]-B| over rho<1 points = ${(s / c).toFixed(4)} (eps0 = ${script.eps0.toFixed(4)}, n=${c})`);
}

const defSel = 0;   // 시작 = 루트(전역 정렬)에서 출발
const bus = d3.dispatch("select", "hoverGroup");
const ctx = { A, B, Af, Bf, script, nodes, states, n, K, sigma: script.sigma, eps0: script.eps0,
              groupColor: makeGroupColor(nodes), sel: defSel, hover: null, bus };

document.getElementById("pair").textContent = `A: ${script.a_name} → B: ${script.b_name}`;
document.getElementById("D").textContent = script.D.toFixed(1);

const views = [createTree(document.getElementById("v-tree"), ctx),
               createStep(document.getElementById("v-step"), ctx),
               createAB(document.getElementById("v-ab"), ctx)];

bus.on("select.main", j => { ctx.sel = j; views.forEach(v => v.update()); });
bus.on("hoverGroup.main", ids => { ctx.hover = ids; views.forEach(v => v.hover && v.hover()); });

views.forEach(v => v.update());
let rt;
new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => views.forEach(v => v.resize ? v.resize() : v.update()), 60); })
  .observe(document.querySelector("main"));
})();
