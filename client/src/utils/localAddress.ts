export function normalizeBackendAddress(input: string): string {
  const trimmed = input.trim();
  if (!trimmed || /[\\\s]/.test(trimmed)) throw new Error('Enter a local backend address, such as 127.0.0.1:8000.');
  let url: URL;
  try { url = new URL(trimmed.includes('://') ? trimmed : `http://${trimmed}`); }
  catch { throw new Error('Enter a valid backend address and port.'); }
  if (!['http:', 'https:'].includes(url.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Only a local backend address is allowed. Do not include a path, token or query.');
  }
  return url.origin;
}
