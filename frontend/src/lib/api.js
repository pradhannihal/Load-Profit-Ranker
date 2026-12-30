async function getJSON(url, options) {
  const resp = await fetch(url, options);
  let body = null;
  try {
    body = await resp.json();
  } catch {
    // Non-JSON (e.g. the proxy can't reach Flask).
  }
  if (!resp.ok && !(resp.status === 422 && body)) {
    throw new Error(`Server error (${resp.status}). Is the backend running?`);
  }
  return body;
}

/** Throws on an unknown region (422) too, so the caller never treats an error body as a price. */
export async function fetchFuel(region) {
  let body;
  try {
    body = await getJSON(`/api/fuel?region=${encodeURIComponent(region)}`);
  } catch (e) {
    e.unreachable = true;
    throw e;
  }
  if (body?.errors?.length) throw new Error(`Unknown fuel region "${region}". Pick your region in Settings.`);
  return body;
}

export function fetchRegions() {
  return getJSON("/api/regions");
}

export function rankLoads(body) {
  return getJSON("/api/rank", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
