// Written with assistance from Claude (Anthropic).
// 순수 함수: 변환, 재생, 경로, hull

function matM(phi, u, a, k, f) {
  const su = Math.exp(u + a / 2), sv = Math.exp(u - a / 2);
  let m = [[su, k * sv], [0, sv]];                              // H S
  if (f) m = [[m[0][0], m[0][1]], [-m[1][0], -m[1][1]]];        // F
  const c = Math.cos(phi), s = Math.sin(phi);
  return [[c * m[0][0] - s * m[1][0], c * m[0][1] - s * m[1][1]],
          [s * m[0][0] + c * m[1][0], s * m[0][1] + c * m[1][1]]];
}

function transform(th, p, ctr) {
  const M = matM(th.phi, th.u, th.a, th.k, th.f), dx = p[0] - ctr[0], dy = p[1] - ctr[1];
  return [M[0][0] * dx + M[0][1] * dy + ctr[0] + th.tx, M[1][0] * dx + M[1][1] * dy + ctr[1] + th.ty];
}

// states[0] = A, states[j+1] = 노드 j 적용 후
function replay(A, nodes) {
  const states = [Float64Array.from(A)];
  for (const nd of nodes) {
    const S = Float64Array.from(states[states.length - 1]);
    for (const i of nd.members) {
      const q = transform(nd.theta, [S[2 * i], S[2 * i + 1]], nd.center);
      S[2 * i] = q[0]; S[2 * i + 1] = q[1];
    }
    states.push(S);
  }
  return states;
}

// t ∈ [0,1], f=0 일 때만. t=0 → p, t=1 → transform(th,p,c)
function pathPoint(th, p, c, t) {
  const M = matM(t * th.phi, t * th.u, t * th.a, t * th.k, 0);
  const dx = p[0] - c[0], dy = p[1] - c[1];
  return [M[0][0] * dx + M[0][1] * dy + c[0] + t * th.tx, M[1][0] * dx + M[1][1] * dy + c[1] + t * th.ty];
}

// 강체 부분(회전·반사·이동)만 적용
function rigid(th, p, c) {
  const dx = p[0] - c[0], dy = th.f ? -(p[1] - c[1]) : p[1] - c[1];
  const co = Math.cos(th.phi), si = Math.sin(th.phi);
  return [co * dx - si * dy + c[0] + th.tx, si * dx + co * dy + c[1] + th.ty];
}

// before 점들 convex hull 둘레를 k등분한 위치. 점이 3개 미만이면 그 점들 자체.
function repPoints(pts, k = 8) {
  if (pts.length < 3) return pts.slice();
  const H = d3.polygonHull(pts);
  if (!H) return pts.slice(0, 2);
  const m = H.length;
  const L = H.map((p, i) => Math.hypot(H[(i + 1) % m][0] - p[0], H[(i + 1) % m][1] - p[1]));
  const tot = d3.sum(L), out = [];
  let acc = 0, j = 0;
  for (let q = 0; q < k; q++) {
    const target = q * tot / k;
    while (j < m - 1 && acc + L[j] < target) { acc += L[j]; j++; }
    const f = L[j] > 0 ? (target - acc) / L[j] : 0, a = H[j], b = H[(j + 1) % m];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

function opsUsed(th, sigma) {
  const ops = [];
  if (Math.abs(th.phi) >= 0.052) ops.push("rotate");
  if (Math.hypot(th.tx, th.ty) / sigma >= 0.05) ops.push("move");
  if (th.f === 1) ops.push("flip");
  if (Math.abs(th.u) >= 0.05 || Math.abs(th.a) >= 0.05) ops.push("scale");
  if (Math.abs(th.k) >= 0.05) ops.push("shear");
  return ops;
}

// 화면 좌표 hull 꼭짓점을 중심에서 px만큼 바깥으로. 점이 3개 미만이면 null.
function hullOf(pts) {
  return pts.length >= 3 ? d3.polygonHull(pts) : null;
}
function padHull(poly, px) {
  const cx = d3.mean(poly, p => p[0]), cy = d3.mean(poly, p => p[1]);
  return poly.map(p => {
    const dx = p[0] - cx, dy = p[1] - cy, d = Math.hypot(dx, dy) || 1;
    return [p[0] + dx / d * px, p[1] + dy / d * px];
  });
}
const polyPath = poly => "M" + poly.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L") + "Z";
