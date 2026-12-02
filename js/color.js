// Written with assistance from Claude (Anthropic).
const C = {
  A: "#4E79A7", B: "#F28E2C", gray: "#BAB0AC", mid: "#79706E", dark: "#555555",
  done: "#D9D4D1", line: "#E5E1DE", ink: "#333333",
};
const PAIRS = [["#59A14F","#8CD17D"],["#E15759","#FF9D9A"],["#499894","#86BCB6"],
                      ["#B6992D","#F1CE63"],["#D37295","#FABFD2"],["#B07AA1","#D4A6C8"],["#9D7660","#D7B5A6"]];

function makeGroupColor(nodes) {
  const top = nodes.filter(d => d.depth === 1).sort((a, b) => b.size - a.size);
  const rank = new Map(top.map((d, i) => [d.id, i]));
  const branch = id => { let d = nodes[id]; while (d.depth > 1) d = nodes[d.parent]; return d.id; };
  const fn = id => {
    if (id === 0) return C.gray;
    const r = rank.get(branch(id));
    if (r === undefined || r >= PAIRS.length) return C.gray;
    return PAIRS[r][nodes[id].depth === 1 ? 0 : 1];
  };
  fn.branch = id => id === 0 ? -1 : branch(id);
  fn.rank = id => id === 0 ? -1 : (rank.get(branch(id)) ?? -1);
  fn.top = top.slice(0, PAIRS.length);
  return fn;
}
