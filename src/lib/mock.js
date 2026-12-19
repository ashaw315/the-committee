// A scripted stand-in for the Claude API, so a whole week can run offline in tests. It exercises every tool and file, not taste.
let n = 0;
const id = () => "toolu_mock_" + (++n);
const text = t => ({ type: "text", text: t });
const use = (name, input) => ({ type: "tool_use", id: id(), name, input });
const reply = (content, stop = "end_turn") => ({ content, stop_reason: stop, usage: { input_tokens: 1000, output_tokens: 200, server_tool_use: { web_search_requests: content.some(b => b.type === "server_tool_use") ? 1 : 0 } } });
const page = (title, links, body) => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1>${body}<p>${links.map(l => `<a href="${l}">${l}</a>`).join(" ")}</p><script src="data.js"></script><script src="../../kit/kit.js"></script><script>KIT.legend()</script></body></html>`;

export class MockClient {
  constructor() { this.calls = 0; }
  async create(p) {
    this.calls++;
    const sys = Array.isArray(p.system) ? p.system.map(b => b.text).join("\n") : String(p.system || "");
    const msgs = p.messages || [];
    const turn = msgs.filter(m => m.role === "assistant").length;
    if (sys.includes("Your mandate, as you believe it: follow a question") && !sys.includes("write your statement")) {
      const day = Number((String(msgs[0].content).match(/Day (\d)\./) || [])[1] || 1);
      const url = `https://example.org/day${day}/source${turn}`;
      const search = [{ type: "server_tool_use", id: id(), name: "web_search", input: { query: `mock query day ${day} turn ${turn}` } }, { type: "web_search_tool_result", tool_use_id: "x", content: [{ type: "web_search_result", url, title: "Mock source" }] }];
      if (turn === 0) return reply([...search, ...(day === 1 ? [use("set_question", { first_notice: "The contact field reads n/a.", question: "Who is the n/a?" })] : []), use("log_move", { move: day === 2 ? "name everyone" : day === 4 ? "what vanished" : "go deeper", reason: "mock" }), use("pin_card", { title: `Card d${day}a`, fact: `A fact found on day ${day}.`, source: url, mark: "documented", thread: "the record", inside: day === 1 })], "tool_use");
      if (turn === 1) return reply([...search, use("log_move", { move: "jump", reason: "mock", from_field: "policy", to_field: `field ${day}` }), use("pin_card", { title: `Absence d${day}`, fact: "Something missing.", mark: "absence", thread: `thread ${day}` }), use("pin_card", { title: `Coincidence d${day}`, fact: "Two things share a date.", source: url, mark: "coincidence", thread: `thread ${day}` }), use("add_string", { from: "K001", to: "K002", verb: "names", type: "documented", reason: "mock" }), ...(day === 2 ? [use("note_hypothesis", { text: "The record has no author." })] : []), ...(day === 4 ? [use("break_hypothesis", { id: "H1", by: "eleven authors found" }), use("note_hypothesis", { text: "The record keeps numbers and drops people." }), use("pin_breaker", { id: "H2", breaker: "outsiders corrected it" })] : [])], "tool_use");
      return reply([use(day === 5 ? "stop_dig" : "end_session", day === 5 ? { why: "loop closed" } : { note: "enough for today" })], "tool_use");
    }
    if (sys.includes("You are the institution's curator")) return reply([text(JSON.stringify({ exchanges: [{ speaker: "curator", text: "Where are the students?" }, { speaker: "artist", text: "Counted, not named." }], taken_on_board: "An empty frame for the students." }))]);
    if (sys.includes("write your statement")) return reply([text(JSON.stringify({ title: "What n/a means", position: 4, against_position: 1, claim: "Public data looks authorless so it can look authoritative.", paragraphs: [{ part: "found", mark: "documented", text: "Eleven people built it.", sources: ["https://example.org/day1/source0"] }, { part: "means", mark: "made", text: "Public data looks authorless so it can look authoritative.", sources: [] }, { part: "against", mark: "documented", text: "Outsiders corrected it.", sources: [] }, { part: "follows", mark: "made", text: "The people outside it answer for it.", sources: [] }, { part: "absence", mark: "absence", text: "The students stay counted.", sources: [] }] }))]);
    if (sys.includes("making the work: one piece of net art")) {
      if (turn === 0) return reply([use("write_page", { path: "index.html", content: page("Seed", ["desktop.html", "roll.html"], "<p>Contact: n/a</p>") }), use("write_page", { path: "bad.html", content: "<p>no kit</p>" }), ...["desktop", "statement", "critic", "gallery"].map((n, i, a) => use("write_page", { path: n + ".html", content: page(n, [a[(i + 1) % 4] + ".html", "index.html"], "<p>" + n + "</p>") }))], "tool_use");
      return reply([use("done_building", { title: "Contact: n/a (mock)", description: "A catalogue entry; mock build.", spine: 2, spine_finding: "the empty contact field", live_window: "index.html", access_note: "Text; no sound; about 5 minutes.", alt: "A record whose contact field reads n/a." })], "tool_use");
    }
    if (sys.includes("You are the gallerist")) return reply([text(JSON.stringify({ exhibition_text: ["One.", "Two.", "Three."], press_release: { opening: "A show with no paintings.", key_work: "The contact field fills with names.", rest: ["Four empty frames."], lineage: "After Muntadas and Onuoha.", quote: { text: "The people outside it answer for it.", mark: "made" }, bio: "The artist lives on a server." }, checklist_medium: "Website (HTML, CSS, JavaScript); research archive", story: { text: "An artist who follows records.", rewrites: [] } }))]);
    if (sys.includes("You are the critic")) return reply([text(JSON.stringify({ headline: "The Artist Who Never Opened the File", dek: "A mock dek.", review: ["The argument is interesting and unearned."], gut: "It's okay.", best: "the Hillsdales", weakest: "the GIF", essay: null, leaned_on: [] }))]);
    if (sys.includes("You are the institution")) return reply([text(JSON.stringify({ decision: "not_acquired", reasons: "Mock reasons." }))]);
    return reply([text("{}")]);
  }
}
