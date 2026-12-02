// Written with assistance from Claude (Anthropic).
const tip = () => document.getElementById("tip");

function opText(th, sigma) {
  const out = [];
  if (Math.abs(th.phi) >= 0.052) out.push(`rotate ${(th.phi * 180 / Math.PI).toFixed(0)}°`);
  if (Math.hypot(th.tx, th.ty) / sigma >= 0.05) out.push(`move ${(Math.hypot(th.tx, th.ty) / sigma).toFixed(1)}σ`);
  if (th.f === 1) out.push("flip");
  if (Math.abs(th.u) >= 0.05) out.push(`scale ×${Math.exp(th.u).toFixed(2)}`);
  if (Math.abs(th.a) >= 0.05) out.push(`aspect ×${Math.exp(th.a).toFixed(2)}`);
  if (Math.abs(th.k) >= 0.05) out.push(`shear ${th.k.toFixed(2)}`);
  return out;
}

function showNodeTip(ev, nd, sigma) {
  const t = tip(), ops = opText(nd.theta, sigma);
  t.innerHTML = `<b>group #${nd.id}</b> · ${nd.size} points<br>paid ${nd.paid.toFixed(1)} · gain ${nd.gain.toFixed(1)} · net ${nd.net.toFixed(1)}` +
    (ops.length ? "<br>" + ops.join("<br>") : "<br>no edit");
  t.style.display = "block";
  moveTip(ev);
}
function moveTip(ev) {
  const t = tip();
  t.style.left = Math.min(ev.clientX + 12, innerWidth - t.offsetWidth - 6) + "px";
  t.style.top = Math.min(ev.clientY + 12, innerHeight - t.offsetHeight - 6) + "px";
}
function hideTip() { tip().style.display = "none"; }
