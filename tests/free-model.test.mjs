import test from 'node:test';
import assert from 'node:assert/strict';
import { verifiedModel } from '../worker/free-model.mjs';

const id = 'z-ai/glm-5.3-flash-free';
const free = {id, pricing: {request:'0.000000'}};

test('direct route checks exact free price without sending credentials or questions', async () => {
  const result = await verifiedModel('glm', async (url, options) => {
    assert.equal(url, 'https://api.orcarouter.ai/v1/models');
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers, undefined);
    assert.equal(options.body, undefined);
    return Response.json({data:[free]});
  });
  assert.equal(result, id);
  await assert.rejects(verifiedModel('z-ai/glm-5.3-flash'), /Unknown free route/);
  assert.equal(await verifiedModel('router', assert.fail), 'orcarouter/free');
});

test('missing, ambiguous and paid prices cannot select a direct model', async () => {
  for (const data of [[], [free, free], [{id}], [{id, pricing:{request:'0.100000'}}],
    [{id, pricing:{request:'0.000000', completion:'1'}}], [{...free,id:'z-ai/glm-5.3-flash'}]]) {
    await assert.rejects(verifiedModel('glm', async () => Response.json({data})), /unverified/);
  }
  await assert.rejects(verifiedModel('glm', async () => new Response(null,{status:503})), /unavailable/);
});
