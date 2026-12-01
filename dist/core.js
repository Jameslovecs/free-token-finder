export function filterOffers(
  offers,
  {
    query = "",
    kind = "all",
    capability = "all",
    noCard = false,
    savedOnly = false,
    saved = [],
  } = {},
) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return offers.filter(
    (o) =>
      words.every((w) =>
        [o.name, o.tagline, o.quota, ...o.capabilities]
          .join(" ")
          .toLowerCase()
          .includes(w),
      ) &&
      (kind === "all" || o.kind === kind) &&
      (capability === "all" || o.capabilities.includes(capability)) &&
      (!noCard || o.cardRequired === "no") &&
      (!savedOnly || saved.includes(o.id)),
  );
}
export function matchOffers(
  offers,
  { capability = "chat", noCard = false, recurringOnly = true } = {},
) {
  return offers
    .filter(
      (o) =>
        o.capabilities.includes(capability) &&
        (!noCard || o.cardRequired === "no") &&
        (!recurringOnly || o.kind === "free-tier"),
    )
    .map((o) => ({
      ...o,
      score:
        (o.kind === "free-tier" ? 4 : 0) + (o.cardRequired === "no" ? 2 : 0),
      reasons: [
        `Supports ${capability}`,
        ...(o.kind === "free-tier"
          ? ["Recurring free access"]
          : ["Limited or conditional offer"]),
        ...(o.cardRequired === "no"
          ? ["No card required"]
          : ["Check payment requirements"]),
      ],
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}
export function freeModels(data) {
  const strings = (value) =>
    Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
  const zero = (p) =>
    (typeof p === "number" || (typeof p === "string" && p.trim() !== "")) &&
    Number.isFinite(Number(p)) &&
    Number(p) === 0;
  return (Array.isArray(data) ? data : [])
    .filter(
      (m) =>
        typeof m?.id === "string" &&
        /^[a-zA-Z0-9._/-]+:free$/.test(m.id) &&
        m.pricing &&
        zero(m.pricing.prompt) &&
        zero(m.pricing.completion),
    )
    .map((m) => ({
      ...m,
      name: typeof m.name === "string" ? m.name : m.id,
      context_length: Number.isFinite(Number(m.context_length))
        ? Math.max(0, Number(m.context_length))
        : 0,
      supported_parameters: strings(m.supported_parameters),
      architecture: {
        input_modalities: strings(m.architecture?.input_modalities),
        output_modalities: Array.isArray(m.architecture?.output_modalities)
          ? strings(m.architecture.output_modalities)
          : ["text"],
      },
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
export function filterModels(models, query = "", tools = false) {
  return models.filter(
    (m) =>
      `${m.name} ${m.id}`.toLowerCase().includes(query.trim().toLowerCase()) &&
      (!tools || m.supported_parameters?.includes("tools")),
  );
}
export function requestBody(model, prompt) {
  if (
    typeof model !== "string" ||
    (model !== "openrouter/free" && !/^[a-zA-Z0-9._/-]+:free$/.test(model))
  )
    throw new Error("Only free models are allowed.");
  if (!prompt.trim()) throw new Error("Enter a prompt first.");
  if (prompt.length > 12000)
    throw new Error("Keep your prompt under 12,000 characters.");
  return {
    model,
    messages: [{ role: "user", content: prompt.trim() }],
    max_tokens: 512,
  };
}
export function codeExample(language, model = "openrouter/free") {
  const body = requestBody(
    model,
    "Explain what an API token is in one sentence.",
  );
  if (language === "python")
    return `import os, json, urllib.request\n\nbody = ${JSON.stringify(body, null, 2)}\nrequest = urllib.request.Request(\n    "https://openrouter.ai/api/v1/chat/completions",\n    data=json.dumps(body).encode(),\n    headers={\n        "Authorization": "Bearer " + os.environ["OPENROUTER_API_KEY"],\n        "Content-Type": "application/json",\n    },\n)\nwith urllib.request.urlopen(request, timeout=60) as response:\n    result = json.load(response)\n    print(result["choices"][0]["message"]["content"])`;
  if (language === "curl")
    return `curl https://openrouter.ai/api/v1/chat/completions \\\n  -H "Authorization: Bearer $OPENROUTER_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(body, null, 2).replaceAll("'", "'\\''")}'`;
  return `// Node.js 20+. Set OPENROUTER_API_KEY in your environment.\nconst response = await fetch("https://openrouter.ai/api/v1/chat/completions", {\n  method: "POST",\n  headers: {\n    Authorization: \`Bearer \${process.env.OPENROUTER_API_KEY}\`,\n    "Content-Type": "application/json",\n  },\n  body: JSON.stringify(${JSON.stringify(body, null, 2).replaceAll("\n", "\n  ")}),\n});\nconst result = await response.json();\nif (!response.ok) throw new Error(result.error?.message || response.statusText);\nconsole.log(result.choices[0].message.content);`;
}
export function apiError(status) {
  if (status === 401)
    return "Your key was rejected. Create or check your OpenRouter API key and try again.";
  if (status === 402)
    return "This account cannot use this route at its current balance. Check the account on OpenRouter. TokenTrail will not switch to a paid model.";
  if (status === 429)
    return "The provider rate limit was reached. Wait before retrying, or select another free model. Account-wide limits may still apply.";
  if (status === 404 || status === 503)
    return "This free model is currently unavailable. Choose another free model and try again.";
  return "The provider could not complete this request. Please try again later.";
}
