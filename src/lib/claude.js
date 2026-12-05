// Thin wrapper over the Anthropic SDK, with usage logging and a scripted mock for offline tests.
import fs from "node:fs";
import path from "node:path";

export async function makeClient({ mock, cfg }) {
  if (mock) {
    const { MockClient } = await import("./mock.js");
    return new MockClient();
  }
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("Set ANTHROPIC_API_KEY (a GitHub Actions secret in the repo).");
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const anthropic = new Anthropic();
  return {
    async create(params) {
      const betas = params.betas;
      delete params.betas;
      cache(params);
      if (betas?.length) return anthropic.beta.messages.create({ ...params, betas });
      return anthropic.messages.create(params);
    }
  };
}

export function prompt(root, ...names) {
  return names.map(n => fs.readFileSync(path.join(root, "prompts", n + ".md"), "utf8")).join("\n\n");
}

export function textOf(msg) {
  return (msg.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();
}

// Pull the first JSON object out of a model reply.
export function jsonOf(msg) {
  const t = textOf(msg).replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = t.indexOf("{"), end = t.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("No JSON in reply: " + t.slice(0, 200));
  return JSON.parse(t.slice(start, end + 1));
}

export function track(state, msg) {
  const u = msg.usage || {};
  state.usage.input_tokens += u.input_tokens || 0;
  state.usage.output_tokens += u.output_tokens || 0;
  const st = u.server_tool_use || {};
  state.usage.searches += st.web_search_requests || 0;
  state.usage.fetches += st.web_fetch_requests || 0;
}

// Prompt caching: system, tools and the conversation so far are re-read every turn, so mark three breakpoints.
const C = { type: "ephemeral" };
function cache(p) {
  if (typeof p.system === "string") p.system = [{ type: "text", text: p.system, cache_control: C }];
  if (p.tools?.length) p.tools = p.tools.map((t, i) => i === p.tools.length - 1 ? { ...t, cache_control: C } : t);
  const last = p.messages?.length - 1;
  if (last >= 0) p.messages = p.messages.map((m, i) => {
    if (i !== last) return m;
    const content = typeof m.content === "string" ? [{ type: "text", text: m.content }] : [...m.content];
    content[content.length - 1] = { ...content[content.length - 1], cache_control: C };
    return { ...m, content };
  });
}
