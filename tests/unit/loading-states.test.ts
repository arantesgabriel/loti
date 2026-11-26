import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PendingLabel, ProcessLoading, Skeleton } from "@/components/ui/loading";

describe("loading primitives", () => {
  it("exposes measured progress and omits a value while progress is unknown", () => {
    const label = "Importação QC";
    const measured = renderToStaticMarkup(createElement(ProcessLoading, { label, progress: { completed: 3, total: 8 } }));
    const unknown = renderToStaticMarkup(createElement(ProcessLoading, { label }));
    const invalid = renderToStaticMarkup(createElement(ProcessLoading, { label, progress: { completed: 9, total: 8 } }));
    expect(measured).toContain('aria-label="Importação QC"');
    expect(measured).toContain('max="8"');
    expect(measured).toContain('value="3"');
    expect(unknown).not.toContain("value=");
    expect(invalid).not.toContain("value=");
  });

  it("keeps the two button labels mounted and only exposes the current one", () => {
    const labels = { label: "Salvando…", children: "Salvar" };
    const idle = renderToStaticMarkup(createElement(PendingLabel, { ...labels, pending: false }));
    const pending = renderToStaticMarkup(createElement(PendingLabel, { ...labels, pending: true }));
    expect(idle).toContain('aria-hidden="true">Salvando…');
    expect(pending).toContain('aria-hidden="true">Salvar');
    expect(pending).toContain('aria-hidden="false">Salvando…');
  });

  it("keeps skeleton geometry out of the accessibility tree", () => {
    expect(renderToStaticMarkup(createElement(Skeleton, { className: "loading-line" }))).toContain('aria-hidden="true"');
  });
});
