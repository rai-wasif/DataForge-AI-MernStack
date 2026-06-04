async function askAnalyst({ context, question }) {
  const apiKey = process.env.GROQ_API_KEY || process.env.GROK_API_KEY;
  const model = process.env.GROQ_MODEL || "llama-3.1-8b-instant";

  if (!apiKey || apiKey.includes("replace-with")) {
    return buildFallbackAnswer(context, question);
  }

  const messages = [
    {
      role: "system",
      content:
        "You are DataForge AI's data analyst. Answer only from the supplied project context. Be concise, practical, and explicit when evidence is missing."
    },
    {
      role: "user",
      content: `Project context:\n${JSON.stringify(context, null, 2).slice(0, 12000)}\n\nQuestion: ${question}`
    }
  ];

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.25,
      max_tokens: 650
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    return `${buildFallbackAnswer(context, question)}\n\nLLM provider note: ${response.status} ${errorText.slice(0, 180)}`;
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || buildFallbackAnswer(context, question);
}

function buildFallbackAnswer(context, question) {
  const best = context.latestRun?.bestModel;
  const quality = context.dataset?.qualityScore;
  const target = context.latestRun?.targetColumn || context.dataset?.targetColumn || "the selected target";
  const topFeatures = context.latestRun?.featureImportance?.slice(0, 5).map((item) => item.feature).filter(Boolean) || [];

  const lines = [
    "I can answer from the stored project context, but the LLM key is not configured or the provider call failed.",
    `Dataset quality score: ${quality ?? "not available"}.`,
    `Target column: ${target}.`
  ];

  if (best) {
    lines.push(`Best model: ${best.name || best.model || "not available"} with primary score ${best.primaryScore ?? best.score ?? "not available"}.`);
  }

  if (topFeatures.length) {
    lines.push(`Most influential features: ${topFeatures.join(", ")}.`);
  }

  lines.push(`Question received: "${question}"`);
  return lines.join("\n");
}

module.exports = {
  askAnalyst
};
