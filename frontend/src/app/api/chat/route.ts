type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export async function POST(request: Request) {
  let body: { messages?: unknown };

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "The request body must be valid JSON." }, { status: 400 });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return Response.json({ error: "A non-empty messages array is required." }, { status: 400 });
  }

  const messages: ChatMessage[] = [];

  for (const message of body.messages.slice(-20)) {
    if (
      typeof message !== "object" ||
      message === null ||
      !("role" in message) ||
      !("content" in message) ||
      (message.role !== "user" && message.role !== "assistant") ||
      typeof message.content !== "string" ||
      !message.content.trim()
    ) {
      return Response.json({ error: "Each message must have a valid role and content." }, { status: 400 });
    }

    messages.push({
      role: message.role,
      content: message.content.trim(),
    });
  }

  const ollamaUrl = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434";
  const model = process.env.OLLAMA_MODEL ?? "qwen2.5:3b";
  const structuredPrompt = {
    role: "system" as const,
    content:
      "Be clear and concise. Format answers for readability: start with a short direct summary, " +
      "use clear Markdown headings for multiple ideas, bullet points for lists, numbered steps " +
      "for procedures, short paragraphs, and bold important terms. Do not return one dense paragraph.",
  };

  try {
    const response = await fetch(`${ollamaUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [structuredPrompt, ...messages],
        stream: false,
      }),
      signal: AbortSignal.timeout(120_000),
    });

    if (!response.ok) {
      const detail = await response.text();
      return Response.json(
        { error: `The local AI service returned an error (${response.status}). ${detail}` },
        { status: 502 }
      );
    }

    const data = await response.json();
    const answer = data?.message?.content;

    if (typeof answer !== "string" || !answer.trim()) {
      return Response.json({ error: "The local AI service returned an empty answer." }, { status: 502 });
    }

    return Response.json({ answer: answer.trim() });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown error";
    return Response.json(
      { error: `Could not reach the local AI service. ${detail}` },
      { status: 503 }
    );
  }
}
