import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {
  filterOffers,
  matchOffers,
  freeModels,
  filterModels,
  requestBody,
  codeExample,
  apiError,
} from "../dist/core.js";

const offers = [
  {
    id: "trial",
    name: "Acme Trial",
    tagline: "Fast chat",
    quota: "One-time credit",
    kind: "trial",
    capabilities: ["chat"],
    cardRequired: "yes",
  },
  {
    id: "zeta",
    name: "Zeta Free",
    tagline: "Fast speech",
    quota: "Daily allowance",
    kind: "free-tier",
    capabilities: ["chat", "audio"],
    cardRequired: "no",
  },
  {
    id: "alpha",
    name: "Alpha Free",
    tagline: "Code and chat",
    quota: "Monthly allowance",
    kind: "free-tier",
    capabilities: ["chat", "code"],
    cardRequired: "no",
  },
  {
    id: "vision",
    name: "Vision Free",
    tagline: "Image understanding",
    quota: "Daily allowance",
    kind: "free-tier",
    capabilities: ["vision"],
    cardRequired: "varies",
  },
];

test("offer discovery combines case-insensitive words with type, capability, and card filters", () => {
  assert.deepEqual(
    filterOffers(offers, {
      query: "  FAST  DAILY ",
      kind: "free-tier",
      capability: "audio",
      noCard: true,
    }).map((o) => o.id),
    ["zeta"],
  );
  assert.deepEqual(filterOffers(offers, { query: "does not exist" }), []);
  assert.equal(filterOffers(offers).length, offers.length);
});

test("saved view and strict no-card mode never include unsaved or unknown-card offers", () => {
  assert.deepEqual(
    filterOffers(offers, {
      savedOnly: true,
      saved: ["vision", "alpha"],
      noCard: true,
    }).map((o) => o.id),
    ["alpha"],
  );
  assert.deepEqual(filterOffers(offers, { savedOnly: true }), []);
});

test("matching enforces requirements rather than merely ranking unsuitable offers", () => {
  const result = matchOffers(offers, {
    capability: "chat",
    noCard: true,
    recurringOnly: true,
  });
  assert.deepEqual(
    result.map((o) => o.id),
    ["alpha", "zeta"],
  );
  assert.ok(result.every((o) => o.reasons.includes("No card required")));
  assert.deepEqual(matchOffers(offers, { capability: "embeddings" }), []);
});

test("one-time offers can be opted into without hiding recurring matches", () => {
  assert.deepEqual(
    matchOffers(offers, { capability: "chat", recurringOnly: false }).map(
      (o) => o.id,
    ),
    ["alpha", "zeta", "trial"],
  );
  assert.equal(offers[0].score, undefined, "input data is not mutated");
});

const models = [
  {
    id: "vendor/zeta:free",
    name: "Zeta",
    pricing: { prompt: "0", completion: "0" },
    supported_parameters: ["tools"],
  },
  {
    id: "vendor/alpha:free",
    name: "Alpha",
    pricing: { prompt: 0, completion: 0 },
    supported_parameters: [],
  },
  {
    id: "vendor/paid:free",
    name: "Mispriced",
    pricing: { prompt: "0", completion: "0.01" },
  },
  {
    id: "vendor/zero",
    name: "Zero but not free variant",
    pricing: { prompt: "0", completion: "0" },
  },
  { id: "vendor/missing:free", pricing: { prompt: "0" } },
  null,
];

test("live catalog admits only explicitly zero-priced free variants", () => {
  assert.deepEqual(
    freeModels(models).map((m) => m.id),
    ["vendor/alpha:free", "vendor/zeta:free"],
  );
  assert.deepEqual(freeModels(null), []);
  assert.equal(models[0].name, "Zeta", "sorting does not mutate provider data");
});

test("model search combines name/ID search and tool-calling support", () => {
  const available = freeModels(models);
  assert.deepEqual(
    filterModels(available, " VENDOR/ ", true).map((m) => m.id),
    ["vendor/zeta:free"],
  );
  assert.deepEqual(filterModels(available, "alpha", true), []);
});

test("playground sends a bounded non-streaming free request with trimmed prompt", () => {
  assert.deepEqual(requestBody("openrouter/free", "  Hello  "), {
    model: "openrouter/free",
    messages: [{ role: "user", content: "Hello" }],
    max_tokens: 512,
  });
  assert.equal(
    requestBody("vendor/model:free", "x".repeat(12000)).messages[0].content
      .length,
    12000,
  );
});

test("playground blocks paid models, empty prompts, and oversized prompts", () => {
  assert.throws(() => requestBody("vendor/paid", "Hello"), /Only free models/);
  assert.throws(
    () => requestBody("vendor/free-trial", "Hello"),
    /Only free models/,
  );
  assert.throws(() => requestBody("openrouter/free", " \n "), /Enter a prompt/);
  assert.throws(
    () => requestBody("openrouter/free", "x".repeat(12001)),
    /12,000/,
  );
});

test("all generated snippets use the selected free model and environment credentials", () => {
  for (const language of ["javascript", "python", "curl"]) {
    const snippet = codeExample(language, "vendor/zeta:free");
    assert.match(snippet, /vendor\/zeta:free/);
    assert.match(snippet, /OPENROUTER_API_KEY/);
    assert.match(snippet, /max_tokens["']?: 512/);
    assert.doesNotMatch(snippet, /sk-or-/);
    assert.throws(
      () => codeExample(language, "vendor/paid"),
      /Only free models/,
    );
  }
});

test("JavaScript quickstart executes with an environment key and prints provider output", async () => {
  let sent;
  const output = [];
  const context = vm.createContext({
    process: { env: { OPENROUTER_API_KEY: "test-only-placeholder" } },
    fetch: async (url, options) => {
      sent = { url, options };
      return {
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "It works." } }],
        }),
      };
    },
    console: { log: (value) => output.push(value) },
  });
  await vm.runInContext(`(async()=>{${codeExample("javascript")}})()`, context);
  assert.equal(sent.url, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(
    sent.options.headers.Authorization,
    "Bearer test-only-placeholder",
  );
  assert.equal(JSON.parse(sent.options.body).model, "openrouter/free");
  assert.deepEqual(output, ["It works."]);
});

test("JavaScript quickstart reports a failed provider response", async () => {
  const context = vm.createContext({
    process: { env: { OPENROUTER_API_KEY: "test-only-placeholder" } },
    fetch: async () => ({
      ok: false,
      statusText: "Unauthorized",
      json: async () => ({ error: { message: "Invalid key" } }),
    }),
    console,
  });
  await assert.rejects(
    vm.runInContext(`(async()=>{${codeExample("javascript")}})()`, context),
    /Invalid key/,
  );
});

test("errors give actionable guidance without a paid fallback", () => {
  assert.match(apiError(401), /key was rejected/);
  assert.match(apiError(402), /will not switch to a paid model/);
  assert.match(apiError(429), /Account-wide limits/);
  assert.match(apiError(503), /unavailable/);
  assert.match(apiError(500), /try again later/);
});

test("catalog rejects malformed model IDs and missing or coercible prices", () => {
  const candidate = (id, prompt, completion) => ({
    id,
    name: "Candidate",
    pricing: { prompt, completion },
  });
  const invalid = [
    candidate(17, "0", "0"),
    candidate({}, "0", "0"),
    candidate(null, "0", "0"),
    candidate("vendor/empty:free", "", "0"),
    candidate("vendor/space:free", "0", "  "),
    candidate("vendor/boolean:free", false, "0"),
    candidate("vendor/null:free", "0", null),
    candidate("vendor/array:free", [], "0"),
    candidate("vendor/object:free", {}, "0"),
    candidate("vendor/nan:free", "NaN", "0"),
    candidate("vendor/infinite:free", Infinity, "0"),
    candidate("vendor/missing:free", undefined, "0"),
  ];
  assert.deepEqual(freeModels(invalid), []);
  assert.deepEqual(
    freeModels([...invalid, candidate("vendor/valid:free", "0.000", 0)]).map(
      (m) => m.id,
    ),
    ["vendor/valid:free"],
  );
});

test("unsafe model identifiers cannot enter a request or generated executable snippet", () => {
  const unsafe = [
    null,
    undefined,
    42,
    {},
    "",
    ":free",
    "vendor/model:free\n",
    "vendor/model';alert(1);//:free",
    "vendor/$(whoami):free",
    "vendor/`whoami`:free",
    'vendor/"quote:free',
    "vendor/model name:free",
    "vendor/model\\path:free",
    "<script>:free",
  ];
  for (const model of unsafe) {
    assert.throws(
      () => requestBody(model, "Hello"),
      /Only free models/,
      String(model),
    );
    if (model !== undefined)
      for (const language of ["javascript", "python", "curl"])
        assert.throws(
          () => codeExample(language, model),
          /Only free models/,
          `${language}: ${String(model)}`,
        );
  }
  assert.equal(
    requestBody("vendor/model-v1.2_preview:free", "Hello").model,
    "vendor/model-v1.2_preview:free",
  );
});
