import assert from 'node:assert/strict';
import { RequestContext } from '@mastra/core/request-context';
import {
  GET_AGENT_BY_ID_ROUTE,
  LIST_AGENTS_ROUTE,
  UPDATE_AGENT_MODEL_IN_MODEL_LIST_ROUTE,
} from '@mastra/server/handlers/agents';
import { agentId, gatewayId, mastra, modelConfigId, modelRef, providerModel } from './src/mastra/index.ts';

const args = { mastra, agentId, requestContext: new RequestContext() };
const store = await mastra.getStorage().getStore('agents');
const codeAgent = mastra.getAgent(agentId);
const getDraft = () => store.getByIdResolved(agentId, { status: 'draft' });
const ref = ({ provider, modelId }) => `${provider}/${modelId}`;

const [original] = await codeAgent.getModelList();
assert.equal(original.model.gatewayId, gatewayId);
assert.equal(original.maxRetries, 1);
assert.ok(!(await getDraft()), 'Expected no draft before the save');

const detail = await GET_AGENT_BY_ID_ROUTE.handler(args);
const agents = await LIST_AGENTS_ROUTE.handler(args);
const detailModel = detail.modelList.find(({ id }) => id === modelConfigId).model;
const listModel = agents[agentId].modelList.find(({ id }) => id === modelConfigId).model;
console.log(`Code-defined reference:       ${modelRef}`);
console.log(`Code-defined gateway:         ${original.model.gatewayId}`);
console.log(`GET agent detail model:       ${JSON.stringify(detailModel)}`);
console.log(`GET agent list model:         ${JSON.stringify(listModel)}`);

const result = await UPDATE_AGENT_MODEL_IN_MODEL_LIST_ROUTE.handler({
  ...args,
  modelConfigId,
  ...UPDATE_AGENT_MODEL_IN_MODEL_LIST_ROUTE.bodySchema.parse({
    model: { provider: gatewayId, modelId: providerModel },
    maxRetries: 2,
  }),
});
console.log(`POST response:                ${JSON.stringify(result)}`);

const draft = await getDraft();
const stored = draft?.modelList?.find(({ id }) => id === modelConfigId);
assert.equal(stored?.maxRetries, 2, 'The POST must actually create a draft with the changed retry count');
console.log(`Expected stored reference:    ${modelRef}`);
console.log(`Actual stored reference:      ${ref(stored)}`);
console.log(`Stored draft entry:           ${JSON.stringify(stored)}`);

// Reapply the draft to the code-defined agent, not to the agent mutated by the POST.
assert.equal((await codeAgent.getModelList())[0].maxRetries, 1);
const reloaded = await mastra.getEditor().agent.applyStoredOverrides(codeAgent, { status: 'draft' });
const [hydrated] = await reloaded.getModelList();
assert.equal(hydrated.maxRetries, 2, 'The Editor must have reloaded the stored list');
console.log(`Gateway after draft reload:   ${hydrated.model.gatewayId}`);

for (const read of [detailModel, listModel]) {
  assert.equal(ref(read), providerModel);
  assert.ok(!Object.hasOwn(read, 'gatewayId'));
}
assert.equal(ref(stored), providerModel);
assert.notEqual(hydrated.model.gatewayId, gatewayId);
console.log('Reproduced: both GET responses and the persisted draft lose the custom gateway.');
