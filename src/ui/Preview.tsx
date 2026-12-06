import { useEffect, useState } from "preact/hooks";
import { pageSize, type Layout } from "../core/layout";
import { PT_TO_MM, type PagePlan, type RenderOptions } from "../core/plan";
import { useI18n } from "../i18n";
import { Button } from "./kit";

/** SVG drawing of the sheet in true millimetres, from the same plan as the PDF. */
export function Preview({
  layout,
  pages,
  options,
  onToggleUsed,
}: {
  layout: Layout;
  pages: PagePlan[];
  options: RenderOptions;
  onToggleUsed: (index: number) => void;
}) {
  const { t } = useI18n();
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (page >= pages.length) setPage(Math.max(0, pages.length - 1));
  }, [pages.length, page]);
  const p = pages[Math.min(page, pages.length - 1)];
  const [pw, ph] = pageSize(layout);
  const used = new Set(options.usedSlots);
  const r = layout.cornerRadius ?? 0;
  // A user's own font has a single face, so the PDF prints it without bold.
  const boldFace = options.fontFamily !== "custom";

  return (
    <div class="preview">
      <div class="preview-paper">
        <svg viewBox={`0 0 ${pw} ${ph}`} role="img" aria-label={t("preview.aria", { page: page + 1, pages: pages.length })}>
          <rect class="paper" width={pw} height={ph} />
          {p.labels.map(({ rect, text }) => {
            const first = page === 0;
            const isUsed = first && (used.has(rect.index) || rect.index < options.skip);
            return (
              <g
                key={rect.index}
                class={`label ${text ? "filled" : ""} ${isUsed ? "used" : ""} ${first ? "clickable" : ""}`}
                onClick={first ? () => onToggleUsed(rect.index) : undefined}
              >
                <title>{first ? t(isUsed ? "preview.usedTitle" : "preview.freeTitle", { n: rect.index + 1 }) : `${rect.index + 1}`}</title>
                <rect x={rect.x} y={rect.y} width={rect.width} height={rect.height} rx={r} />
                {isUsed && (
                  <path
                    class="used-x"
                    d={`M${rect.x + 3} ${rect.y + 3}L${rect.x + rect.width - 3} ${rect.y + rect.height - 3}M${rect.x + rect.width - 3} ${rect.y + 3}L${rect.x + 3} ${rect.y + rect.height - 3}`}
                  />
                )}
                {text?.sender && (
                  <text
                    class="sender"
                    x={text.sender.x}
                    y={text.sender.baseline}
                    style={{ fontSize: `${text.sender.fontSize * PT_TO_MM}px` }}
                  >
                    {text.sender.text}
                  </text>
                )}
                {text && (
                  <text class={text.truncated ? "truncated" : ""} style={{ fontSize: `${text.fontSize * PT_TO_MM}px` }}>
                    {text.lines.map((line, i) => (
                      <tspan
                        key={i}
                        x={text.xs[i]}
                        y={text.baselines[i]}
                        font-weight={text.boldFirst && i < text.nameLines && boldFace ? 700 : undefined}
                      >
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
          <Button
            variant="ghost"
            size="sm"
            icon="chevronLeft"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
            aria-label={t("preview.prev")}
          />
          <span>{t("preview.page", { page: page + 1, pages: pages.length })}</span>
          <Button
            variant="ghost"
            size="sm"
            icon="chevronRight"
            disabled={page >= pages.length - 1}
            onClick={() => setPage(page + 1)}
            aria-label={t("preview.next")}
          />
        </div>
      )}
    </div>
  );
}
