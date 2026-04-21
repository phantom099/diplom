const API_BASE = import.meta.env.VITE_API_BASE ?? "";

export async function httpJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const finalUrl = API_BASE + url;

  console.log("[HTTP] request", {
    url: finalUrl,
    method: init?.method || "GET",
    body: init?.body,
  });

  const res = await fetch(finalUrl, init);
  const text = await res.text().catch(() => "");

  console.log("[HTTP] response", {
    url: finalUrl,
    status: res.status,
    ok: res.ok,
    text,
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }

  return text ? (JSON.parse(text) as T) : ({} as T);
}

export async function httpUpload<T>(url: string, formData: FormData): Promise<T> {
  const finalUrl = API_BASE + url;

  console.log("[HTTP] upload request", {
    url: finalUrl,
    keys: Array.from(formData.keys()),
  });

  const res = await fetch(finalUrl, {
    method: "POST",
    body: formData,
  });

  const text = await res.text().catch(() => "");

  console.log("[HTTP] upload response", {
    url: finalUrl,
    status: res.status,
    ok: res.ok,
    text,
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }

  return text ? (JSON.parse(text) as T) : ({} as T);
}