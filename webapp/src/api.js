export async function ping(base = import.meta.env.VITE_API_URL || '') {
  const r = await fetch(`${base}/health`)
  return r.json()
}
