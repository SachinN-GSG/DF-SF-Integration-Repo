import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function getAgentAssist(messages: { role: string; content: string }[]) {
  const prompt = `
    You are a Google CCAI Agent Assist service. 
    Analyze the following conversation between a customer and an agent.
    Provide 3 helpful suggestions for the agent:
    1. A recommended response.
    2. A relevant knowledge base article title.
    3. A suggested action (e.g., "Check billing status", "Escalate to Tier 2").

    Conversation:
    ${messages.map(m => `${m.role}: ${m.content}`).join("\n")}

    Return the result in JSON format:
    {
      "recommendedResponse": "...",
      "knowledgeBase": "...",
      "suggestedAction": "..."
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });
    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("Agent Assist Error:", error);
    return null;
  }
}

export async function getConversationSummary(messages: { role: string; content: string }[]) {
  const prompt = `
    Summarize the following customer service conversation in 2-3 concise bullet points.
    Focus on the customer's issue and the current resolution status.

    Conversation:
    ${messages.map(m => `${m.role}: ${m.content}`).join("\n")}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Summarization Error:", error);
    return "Unable to generate summary at this time.";
  }
}
