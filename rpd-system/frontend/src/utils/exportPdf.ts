import { saveAs } from "file-saver";
import type { RpdDraft } from "../api/rpdDraft";
import { requestTemplateDocxBlob } from "./exportWord";

const API_BASE = import.meta.env.VITE_API_BASE ?? "";

type DraftNameCompat = RpdDraft & {
  index?: string;
  name?: string;
  disciplineIndex?: string;
  disciplineName?: string;
};

async function getErrorText(res: Response): Promise<string> {
  const body = await res.text().catch(() => "");
  if (!body) return `${res.status} ${res.statusText}`.trim();

  try {
    const parsed = JSON.parse(body);
    return parsed?.details || parsed?.error || body;
  } catch {
    return body;
  }
}

function getDraftBaseName(draft: RpdDraft): string {
  const d = draft as DraftNameCompat;

  const index = String(d.index ?? d.disciplineIndex ?? "").trim() || "без_индекса";
  const name = String(d.name ?? d.disciplineName ?? "").trim() || "без_названия";

  return `РПД_${index}_${name}`;
}

export async function exportDraftToPdf(draft: RpdDraft) {
  const docxBlob = await requestTemplateDocxBlob(draft);
  const baseName = getDraftBaseName(draft);

  const fd = new FormData();
  fd.append("file", docxBlob, `${baseName}.docx`);

  const res = await fetch(
    `${API_BASE}/api/convert/pdf?filename=${encodeURIComponent(`${baseName}.pdf`)}`,
    {
      method: "POST",
      body: fd,
    }
  );

  if (!res.ok) {
    throw new Error(await getErrorText(res));
  }

  const pdfBlob = await res.blob();
  saveAs(pdfBlob, `${baseName}.pdf`);
}
