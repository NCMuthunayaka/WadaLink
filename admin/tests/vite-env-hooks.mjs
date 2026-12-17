export async function load(url, context, nextLoad) {
  const result = await nextLoad(url, context);
  if (url.endsWith('.ts') && result.source) {
    const text =
      typeof result.source === 'string'
        ? result.source
        : Buffer.from(result.source).toString('utf8');
    if (text.includes('import.meta.env')) {
      return {
        ...result,
        source: text.replaceAll('import.meta.env', '({ VITE_API_URL: process.env.VITE_API_URL })'),
      };
    }
  }
  return result;
}
