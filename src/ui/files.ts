/** Download, print and file-picking helpers. */

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function downloadText(text: string, filename: string, type: string) {
  downloadBlob(new Blob([text], { type }), filename);
}

const isSafari = () => /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);

/**
 * Opens the browser's print dialog for a PDF. Uses a hidden iframe (Chrome,
 * Edge, Firefox); Safari cannot print PDFs from an iframe, so it gets the PDF
 * in a new tab instead. Returns "dialog" or "tab".
 */
export function printPdfBlob(blob: Blob): Promise<"dialog" | "tab"> {
  const url = URL.createObjectURL(blob);
  if (isSafari()) {
    const w = window.open(url, "_blank");
    if (!w) downloadBlob(blob, "osoitetarrat.pdf");
    setTimeout(() => URL.revokeObjectURL(url), 120_000);
    return Promise.resolve("tab");
  }
  return new Promise((resolve, reject) => {
    document.querySelectorAll("iframe[data-print-frame]").forEach((f) => f.remove());
    const frame = document.createElement("iframe");
    frame.dataset.printFrame = "1";
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0";
    frame.src = url;
    frame.onload = () => {
      // Give the PDF viewer a moment to initialise before printing.
      setTimeout(() => {
        try {
          frame.contentWindow?.focus();
          frame.contentWindow?.print();
          resolve("dialog");
        } catch (e) {
          window.open(url, "_blank");
          resolve("tab");
          void e;
        }
        setTimeout(() => {
          frame.remove();
          URL.revokeObjectURL(url);
        }, 120_000);
      }, 300);
    };
    frame.onerror = () => reject(new Error("PDF:n avaaminen tulostusta varten epäonnistui."));
    document.body.appendChild(frame);
  });
}

export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

export function timestamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
