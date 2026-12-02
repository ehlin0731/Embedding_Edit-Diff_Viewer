# Embedding Edit-Diff Viewer

Explains **how one 2D embedding (A) became another (B)** as a script of edits (rotate / move / scale / flip), with three linked views.
두 2D 임베딩(A → B)의 차이를 "어떤 영역에 어떤 변환이 얼마의 비용으로 가해졌는가"로 설명하는 D3.js v7 시각화입니다.

- **Live demo:** https://ehlin0731.github.io/Embedding_Edit-Diff_Viewer/
- **Source:** https://github.com/ehlin0731/Embedding_Edit-Diff_Viewer
- Demo data: MNIST 500 images → UMAP (A) and A + known synthetic edits (B). No image or label is used on screen.

---

## 1. Run it (실행 방법)

No build step, no install, no internet connection needed (D3 is bundled in `lib/`).
빌드·설치·인터넷 연결이 필요 없습니다(D3는 `lib/`에 포함).

### Option A — double-click (recommended / 권장)

1. **Unzip the whole folder first.** (ZIP 안에서 바로 열면 `js/`, `css/`, `data/`가 로드되지 않아 화면이 비어 보입니다. 반드시 압축을 푼 뒤 실행하세요.)
2. Open `index.html` with **Chrome or Edge** (latest version).
3. Maximize the window (about 1280×800 or larger is comfortable) and wait a second for the three views to draw.

### Option B — local server (if A shows a blank page)

Requires Python 3.

- **Windows:** double-click `run.bat` (opens http://localhost:8000).
- **macOS / Linux:**
  ```bash
  cd <this folder>
  python3 -m http.server 8000
  # then open http://localhost:8000 in a browser
  ```

### Option C — online

Just open the live demo link above.

### Troubleshooting

| Symptom | Fix |
|---|---|
| Blank page / nothing drawn | Unzip the folder first, or use Option B. Press `Ctrl+F5`. |
| Views overlap or are cut off | Maximize the window or zoom out the browser (`Ctrl` + `-`). |
| Still broken | Press `F12` → Console, and check for a red error (usually a missing file). |

---

## 2. How to use (사용 방법)

The page opens with the root step selected. Nothing needs to be clicked to see all three views.

| View | What it shows | Interaction |
|---|---|---|
| **① Step detail** | A and B overlaid, auto-zoomed to the parent group. The selected group moves *before → after* (outlines + 8 representative paths). Gray = already matched, faint blue/orange = not yet matched, ring = still off after this step. | ▶ play (replay the step) · step slider / ‹ › (or ← →) · zoom / pan · reset zoom · minimap |
| **② Edit tree** | The edit script as a tree. Node = group (thumbnail = layout after the step), edge width = cost paid, icon = operation, bar = net gain. | Click a node → updates ① and ③ · hover → exact values · zoom / pan |
| **③ A \| B** | A and B side by side; same color = same group. Bars split the total cost **D** into split / operations / residual. | Hover a group → highlighted in A, B and ② · linked zoom / pan |

---

## 3. Folder structure (폴더 구조)

```
index.html          entry point
run.bat             fallback: local server on Windows
css/style.css
js/                 main.js (state/linking), geom.js (transforms, replay, paths),
                    color.js, tooltip.js, viewStep.js, viewTree.js, viewAB.js
lib/d3.v7.min.js    D3.js v7 (bundled)
data/data.js        the data the page reads (A, B, edit script) as window.EMBEDDIFF
data/*.json         same data as JSON (A, B, script) + truth.json (ground truth of the
                    synthetic edits; for verification only, not used on screen)
```

Scripts are plain `<script>` tags (no ES modules, no `fetch`), which is why the page also works from `file://`.
일반 `<script>` 태그만 사용하므로(ES module·`fetch` 없음) `file://`(더블클릭)에서도 동작합니다.

---

## 4. Data (데이터)

- 500 points × 788 attributes (point id, A/B coordinates, group labels, per-point costs, tree-node parameters), 5 nodes, ~31 KB.
- The edit script comes from an edit-cost solver run offline in Python (RANSAC peeling + greedy recursive split). The page only **replays** the script in the browser, so any pair of embeddings with the same point correspondence can be shown by replacing `data/data.js`.

---

## 5. AI usage & credits

- Claude (Anthropic) was used for slide/report structuring, code implementation (files here carry a note at the top), and data generation, and was reviewed by the author.
- Libraries: [D3.js v7](https://d3js.org/) (ISC license). Offline: umap-learn, scikit-learn, NumPy, MNIST (labels unused).
