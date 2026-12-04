import { useEffect, useState } from "preact/hooks";
import type { Layout } from "../core/layout";
import { PT_TO_MM, type PagePlan, type RenderOptions } from "../core/plan";

interface Props {
  layout: Layout;
  pages: PagePlan[];
  options: RenderOptions;
  onToggleUsed: (index: number) => void;
}

/** SVG drawing of the sheet in true millimetres, from the same plan as the PDF. */
export function Preview({ layout, pages, options, onToggleUsed }: Props) {
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (page >= pages.length) setPage(Math.max(0, pages.length - 1));
  }, [pages.length, page]);
  const p = pages[Math.min(page, pages.length - 1)];
  const [pw, ph] = layout.page === "Letter" ? [215.9, 279.4] : [210, 297];
  const used = new Set(options.usedSlots);
  const r = layout.cornerRadius ?? 0;

  return (
    <div class="preview">
      <div class="preview-paper">
        <svg viewBox={`0 0 ${pw} ${ph}`} role="img" aria-label={`Esikatselu, sivu ${page + 1}/${pages.length}`}>
          <rect class="paper" width={pw} height={ph} />
          {p.labels.map(({ rect, text }) => {
            const isUsed = page === 0 && (used.has(rect.index) || rect.index < options.skip);
            return (
              <g
                key={rect.index}
                class={`label ${text ? "filled" : ""} ${isUsed ? "used" : ""} ${page === 0 ? "clickable" : ""}`}
                onClick={page === 0 ? () => onToggleUsed(rect.index) : undefined}
              >
                <title>
                  {page === 0
                    ? isUsed
                      ? `Tarra ${rect.index + 1}: merkitty käytetyksi – klikkaa vapauttaaksesi`
                      : `Tarra ${rect.index + 1} – klikkaa merkitäksesi käytetyksi (jo irrotettu)`
                    : `Tarra ${rect.index + 1}`}
                </title>
                <rect x={rect.x} y={rect.y} width={rect.width} height={rect.height} rx={r} />
                {isUsed && (
                  <path
                    class="used-x"
                    d={`M${rect.x + 3} ${rect.y + 3} L${rect.x + rect.width - 3} ${rect.y + rect.height - 3} M${rect.x + rect.width - 3} ${rect.y + 3} L${rect.x + 3} ${rect.y + rect.height - 3}`}
                  />
                )}
                {text && (
                  <text class={text.truncated ? "truncated" : ""} style={{ fontSize: `${text.fontSize * PT_TO_MM}px` }}>
                    {text.lines.map((line, i) => (
                      <tspan key={i} x={text.xs[i]} y={text.baselines[i]}>
                        {line}
                      </tspan>
                    ))}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      {pages.length > 1 && (
        <div class="pager">
          <button class="btn ghost small" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Edellinen sivu">
            ◀
          </button>
          <span>
            Arkki {page + 1} / {pages.length}
          </span>
          <button class="btn ghost small" disabled={page >= pages.length - 1} onClick={() => setPage(page + 1)} aria-label="Seuraava sivu">
            ▶
          </button>
        </div>
      )}
    </div>
  );
}
