export const freeRouter = 'orcarouter/free';
export const freeGlm = 'z-ai/glm-5.3-flash-free';
const aliases = new Map([
  ['deepseek', 'deepseek/deepseek-v4.1-flash-1214-free'],
  ['glm', freeGlm]
]);

export async function verifiedModel(route, request = fetch) {
  if (route === 'router') return freeRouter;
  const id = aliases.get(route);
  if (!id?.endsWith('-free')) throw new Error('Unknown free route.');
  const response = await request('https://api.orcarouter.ai/v1/models', {
    redirect: 'manual', signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error('Model catalog unavailable.');
  const {data} = await response.json();
  const matches = data.filter(model => model.id === id);
  const price = matches[0]?.pricing;
  if (matches.length !== 1 || price?.request !== '0.000000' || Object.keys(price).length !== 1) {
    throw new Error('Free request price unverified.');
  }
  return id;
}
