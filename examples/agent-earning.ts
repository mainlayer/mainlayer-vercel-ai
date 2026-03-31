/**
 * Example: AI Agent That Earns Money
 *
 * An agent that discovers resources on Mainlayer and autonomously
 * purchases access when needed to fulfill user requests.
 *
 * Run with:
 *   MAINLAYER_API_KEY=... OPENAI_API_KEY=... npx ts-node examples/agent-earning.ts
 */

import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { createMainlayerTools } from '../src/index';

const apiKey = process.env.MAINLAYER_API_KEY;
if (!apiKey) throw new Error('MAINLAYER_API_KEY required');

const tools = createMainlayerTools({ apiKey, wallet: 'agent_bot_001' });

async function runAgent(task: string) {
  console.log(`\n🤖 Agent Task: ${task}\n`);

  const result = await generateText({
    model: openai('gpt-4o-mini'),
    tools: {
      discover: tools.discoverResources,
      checkAccess: tools.checkAccess,
      pay: tools.payForResource,
      getDetails: tools.getResourceDetails,
    },
    prompt: task,
    maxSteps: 10,
  });

  console.log('\n📋 Agent Result:');
  console.log(result.text);

  if (result.toolResults && result.toolResults.length > 0) {
    console.log('\n🛠️  Tools Used:');
    result.toolResults.forEach((tr) => {
      console.log(`  - ${tr.toolName}: ${tr.result ? 'success' : 'failed'}`);
    });
  }
}

async function main() {
  // Task 1: Discover and list resources
  await runAgent(
    'Search for weather APIs on Mainlayer and list the top 3 with their prices.'
  );

  // Task 2: Check access and pay if needed
  await runAgent(
    'Check if agent_bot_001 has access to a premium weather API resource. If not, purchase access.'
  );

  // Task 3: Use a resource
  await runAgent(
    'Get details about res_weather_pro and verify we have access to it.'
  );
}

main().catch(console.error);
