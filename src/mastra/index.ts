import { Mastra } from '@mastra/core';
import { Agent } from '@mastra/core/agent';
import { InMemoryStore } from '@mastra/core/storage';
import { MastraEditor } from '@mastra/editor';

export const agentId = 'gateway-repro';
export const modelConfigId = 'primary';
export const gatewayId = 'example-gateway';
export const providerModel = 'example-provider/example-model';
export const modelRef = `${gatewayId}/${providerModel}` as const;

const gateway = {
  id: gatewayId,
  name: 'Example gateway',
  async fetchProviders() {
    return {};
  },
  buildUrl() {
    throw new Error('The reproduction does not call a model');
  },
  async getApiKey() {
    throw new Error('The reproduction does not use credentials');
  },
};

export const mastra = new Mastra({
  agents: {
    [agentId]: new Agent({
      id: agentId,
      name: 'Gateway reproduction',
      instructions: 'Unused; this repro never calls a model.',
      model: [{ id: modelConfigId, model: modelRef, maxRetries: 1 }],
      editor: { model: true },
    }),
  },
  gateways: { [gatewayId]: gateway },
  storage: new InMemoryStore(),
  editor: new MastraEditor(),
});
