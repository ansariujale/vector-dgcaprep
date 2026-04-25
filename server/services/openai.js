function env(name) {
  const v = process.env[name];
  return v != null ? String(v).trim() : '';
}

function isOpenAiConfigured() {
  return !!env('OPENAI_API_KEY');
}

async function createEmbedding({ input, model }) {
  const apiKey = env('OPENAI_API_KEY');
  if (!apiKey) throw new Error('OPENAI_API_KEY is not set');
  const res = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: model || 'text-embedding-ada-002',
      input,
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`OpenAI embeddings failed (${res.status}): ${text || 'unknown'}`);
  }
  const data = await res.json();
  const vec = data?.data?.[0]?.embedding;
  if (!Array.isArray(vec) || vec.length === 0) throw new Error('OpenAI returned no embedding');
  return vec;
}

module.exports = {
  isOpenAiConfigured,
  createEmbedding,
};

