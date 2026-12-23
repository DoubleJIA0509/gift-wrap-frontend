export async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) }
  let body = options.body
  if (body && !(body instanceof FormData) && typeof body !== 'string') {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }
  const response = await fetch(path, { ...options, headers, body })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || '请求没有完成')
  return data
}
