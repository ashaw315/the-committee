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

export function track(state, msg, role = "other") {
  const u = msg.usage || {};
  state.usage.input_tokens += u.input_tokens || 0;
  state.usage.output_tokens += u.output_tokens || 0;
  const k = `${role}|${msg.model || "?"}`, b = ((state.usage.by ||= {})[k] ||= { input: 0, output: 0, cache_read: 0, cache_write: 0, calls: 0 });
  b.input += u.input_tokens || 0; b.output += u.output_tokens || 0; b.cache_read += u.cache_read_input_tokens || 0; b.cache_write += u.cache_creation_input_tokens || 0; b.calls++;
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

// What the season cost, by agent and model, from the tracked usage and the prices in config.
export function costOf(usage, prices = {}) {
  const rows = Object.entries(usage.by || {}).map(([k, b]) => {
    const [role, model] = k.split("|"), p = prices[model] || prices[model?.replace(/-\d{8}$/, "")] || null;
    const usd = p ? (b.input * p.input + b.cache_write * p.input * 1.25 + b.cache_read * p.cache_read + b.output * p.output) / 1e6 : null;
    return { role, model, ...b, usd: usd == null ? null : +usd.toFixed(3) };
  });
  return { rows, total_usd: +rows.reduce((a, r) => a + (r.usd || 0), 0).toFixed(2), note: prices._note || "" };
}
