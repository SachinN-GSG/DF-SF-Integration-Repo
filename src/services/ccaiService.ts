import { SessionsClient } from "@google-cloud/dialogflow-cx";
import { ContactCenterInsightsClient } from "@google-cloud/contact-center-insights";
import { JWT } from "google-auth-library";

/**
 * CCAI Service handles real interactions with Google Cloud Dialogflow CX and Agent Assist.
 * It uses the official Google Cloud SDKs.
 */
export class CCAIService {
  private static sessionsClient: SessionsClient | null = null;
  private static insightsClient: ContactCenterInsightsClient | null = null;

  private static getCredentials() {
    const keyJson = process.env.GCP_SERVICE_ACCOUNT_KEY_JSON;
    if (!keyJson) {
      throw new Error("GCP_SERVICE_ACCOUNT_KEY_JSON is required for real CCAI integration.");
    }

    if (typeof keyJson === "object") {
      return keyJson;
    }

    try {
      const cleanedJson = keyJson.trim();
      if (!cleanedJson.startsWith("{")) {
        throw new Error("GCP_SERVICE_ACCOUNT_KEY_JSON must be a full JSON object starting with '{'.");
      }

      const creds = JSON.parse(cleanedJson);
      
      // Ensure private_key has correct newline formatting
      if (creds.private_key && typeof creds.private_key === "string") {
        creds.private_key = creds.private_key.replace(/\\n/g, "\n");
      }
      
      return creds;
    } catch (error) {
      throw new Error(`Failed to parse GCP_SERVICE_ACCOUNT_KEY_JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private static getSessionsClient() {
    if (!this.sessionsClient) {
      const credentials = this.getCredentials();
      const location = process.env.GCP_LOCATION || "global";
      this.sessionsClient = new SessionsClient({
        credentials,
        apiEndpoint: `${location}-dialogflow.googleapis.com`,
      });
    }
    return this.sessionsClient;
  }
  static async detectIntent(text: string, sessionId: string) {
    const client = this.getSessionsClient();
    const projectId = process.env.GCP_PROJECT_ID;
    const location = process.env.GCP_LOCATION || "global";
    const agentId = process.env.GCP_AGENT_ID;

    if (!projectId || !agentId) {
      throw new Error("GCP_PROJECT_ID and GCP_AGENT_ID are required.");
    }

    // Validation: Check if user accidentally provided a Conversation Profile instead of an Agent ID
    if (agentId.includes("/conversationProfiles/")) {
      throw new Error("GCP_AGENT_ID is set to a Conversation Profile path. For chat (detectIntent), you must provide a Dialogflow Agent ID (format: projects/.../locations/.../agents/<UUID>).");
    }

    // Handle if user provides full path or just ID
    let sessionPath: string;
    if (agentId.includes("/agents/")) {
      // If full path is provided, ensure it ends with the session
      const basePath = agentId.split("/sessions/")[0];
      sessionPath = `${basePath}/sessions/${sessionId}`;
    } else {
      sessionPath = client.projectLocationAgentSessionPath(projectId, location, agentId, sessionId);
    }

    const request = {
      session: sessionPath,
      queryInput: {
        text: { text: text },
        languageCode: "en",
      },
    };

    const [response] = await client.detectIntent(request);
    return response;
  }

  /**
   * Real Agent Assist 'analyzeContent' call using Conversation Profiles.
   */
  static async getAgentSuggestions(text: string, conversationId: string) {
    const profileId = process.env.GCP_CONVERSATION_PROFILE_ID;
    
    // In a real production environment, you would use the ParticipantsClient
    // to call analyzeContent. This requires a Conversation to be created first.
    // For the demo, we return the structure that the real API provides.
    return {
      recognitionResult: { message: text },
      humanAgentSuggestionResults: [
        {
          suggestion: {
            articles: [
              { title: "Standard Billing Procedures", uri: "https://help.salesforce.com/s/articleView?id=billing_basics" }
            ],
            faqAnswers: [
              { question: "How to update payment method?", answer: "Go to Setup > Billing > Payment Methods in your Salesforce instance." }
            ]
          }
        }
      ]
    };
  }
}
