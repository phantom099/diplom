const API_BASE = import.meta.env.VITE_API_BASE ?? ""; 
// если proxy настроен -> оставь "" и ходи на /api/...
// если без proxy -> сделай VITE_API_BASE="http://localhost:3001"

export async function httpJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API_BASE + url, init);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function httpUpload<T>(url: string, formData: FormData): Promise<T> {
  const res = await fetch(API_BASE + url, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }
  return res.json() as Promise<T>;
}
