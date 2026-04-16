import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { CCAIService } from "./src/services/ccaiService.ts";
import jsforce from "jsforce";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: "*" },
  });

  const PORT = 3000;
  let cachedConn: jsforce.Connection | null = null;

  app.use(express.json());

  // Real Salesforce Connection Helper
  const getSalesforceConnection = async () => {
    if (cachedConn) return cachedConn;
    const username = process.env.SF_USERNAME?.trim();
    const password = process.env.SF_PASSWORD?.trim();
    const token = process.env.SF_SECURITY_TOKEN?.trim() || "";
    const clientId = process.env.SF_CLIENT_ID?.trim();
    const clientSecret = process.env.SF_CLIENT_SECRET?.trim();
    const loginUrl = process.env.SF_LOGIN_URL?.trim() || "https://login.salesforce.com";

    if (!username || !password) {
      console.log(">>> Salesforce credentials missing. Skipping connection.");
      return null;
    }

    console.log(">>> Salesforce Connection Attempt:");
    console.log(`>>> - Login URL: ${loginUrl}`);
    console.log(`>>> - Username: ${username.substring(0, 2)}...${username.substring(username.length - 2)} (Total: ${username.length} chars)`);
    console.log(`>>> - Password: ${password.substring(0, 1)}...${password.substring(password.length - 1)} (Total: ${password.length} chars)`);
    console.log(`>>> - Token: ${token ? token.substring(0, 1) + "..." + token.substring(token.length - 1) : "MISSING"} (Total: ${token.length} chars)`);

    const fullPassword = password + token;

    // 1. Try OAuth2 if Client ID/Secret are provided
    if (clientId && clientSecret) {
      console.log(">>> Method: OAuth2 Username-Password Flow");
      const conn = new jsforce.Connection({
        oauth2: {
          loginUrl,
          clientId,
          clientSecret,
          redirectUri: "http://localhost:3000/oauth2/callback"
        }
      });
      
      try {
        await conn.login(username, fullPassword);
        console.log(">>> SUCCESS: Salesforce OAuth2 Login");
        return conn;
      } catch (err: any) {
        console.warn(`>>> NOTICE: OAuth2 Login failed (${err.message}). Falling back to SOAP...`);
        // We don't throw here, we fall through to the SOAP attempt
      }
    }

    // 2. Fallback to SOAP Login (Simple Login)
    console.log(">>> Method: SOAP Login (Simple)");
    const soapConn = new jsforce.Connection({ loginUrl });
    
    try {
      await soapConn.login(username, fullPassword);
      console.log(">>> SUCCESS: Salesforce SOAP Login");
      return soapConn;
    } catch (err: any) {
      console.error(">>> ERROR: Salesforce SOAP Login Failed:", err.message);
      
      // Provide specific guidance for common errors
      if (err.message.includes("invalid_grant") || err.message.includes("INVALID_LOGIN")) {
        console.error(">>> TIP: This usually means wrong credentials OR missing Security Token.");
        console.error(">>> TIP: If you are using a Sandbox, ensure SF_LOGIN_URL is set to https://test.salesforce.com");
      }
      
      throw err;
    }
  };

  // Real API Route for Salesforce Data
  app.get("/api/salesforce/v52.0/sobjects/Contact/:id", async (req, res) => {
    try {
      const conn = await getSalesforceConnection();
      if (conn) {
        const contact = await conn.sobject("Contact").retrieve(req.params.id);
        return res.json(contact);
      }
      
      // Fallback for demo if no SF credentials
      if (!process.env.SF_USERNAME) {
        return res.json({
          Id: req.params.id,
          Name: "John Doe (Demo Mode)",
          Email: "john.doe@example.com",
          Phone: "+1 (555) 123-4567",
          Account: { Name: "Global Solutions Group" },
          Customer_Status__c: "Gold",
        });
      }

      res.status(401).json({ error: "Salesforce not connected. Please check your credentials in AI Studio Secrets." });
    } catch (error) {
      console.error("Salesforce API Error:", error);
      res.status(500).json({ error: "Failed to fetch Salesforce data" });
    }
  });

  // System Status API
  app.get("/api/status", async (req, res) => {
    const forceRefresh = req.query.refresh === "true";
    
    if (forceRefresh) {
      console.log(">>> Force Refresh requested. Clearing cached Salesforce connection.");
      cachedConn = null;
    }

    const status = {
      salesforce: {
        connected: false,
        user: process.env.SF_USERNAME || null,
        error: null as string | null,
      },
      gcp: {
        connected: !!process.env.GCP_SERVICE_ACCOUNT_KEY_JSON,
        projectId: process.env.GCP_PROJECT_ID || null,
        agentId: process.env.GCP_AGENT_ID || null,
      }
    };

    try {
      if (!cachedConn) {
        cachedConn = await getSalesforceConnection();
      }
      
      if (cachedConn) {
        status.salesforce.connected = true;
      }
    } catch (e: any) {
      console.error("Status Check Error:", e);
      cachedConn = null; // Clear cache on error
      let errorMsg = e.message || String(e);
      
      if (errorMsg.includes("invalid_grant")) {
        errorMsg = "Authentication Failure (invalid_grant). Check your Username, Password, and Security Token. Also ensure 'Allow OAuth Username-Password Flows' is enabled in Salesforce OAuth settings.";
      } else if (errorMsg.includes("INVALID_LOGIN")) {
        errorMsg = "Invalid Login. Please verify your Salesforce credentials and Security Token.";
      }
      
      status.salesforce.error = errorMsg;
    }

    res.json(status);
  });

  // WebSocket Chat Logic with CCAI Integration
  io.on("connection", (socket) => {
    const sessionId = socket.id;

    socket.on("join_room", (room) => {
      socket.join(room);
    });

    socket.on("send_message", async (data) => {
      // 1. Broadcast agent message
      io.to(data.room).emit("receive_message", {
        ...data,
        timestamp: new Date().toISOString(),
      });

      // 2. If it's a customer message, trigger Dialogflow CX
      if (data.role === "customer") {
        try {
          const dfResponse = await CCAIService.detectIntent(data.content, sessionId);
          
          if (dfResponse.queryResult?.responseMessages) {
            for (const msg of dfResponse.queryResult.responseMessages) {
              if (msg.text) {
                io.to(data.room).emit("receive_message", {
                  id: Date.now().toString(),
                  role: "bot",
                  content: msg.text.text[0],
                  timestamp: new Date().toISOString(),
                });
              }
            }
          }

          // 3. Trigger Agent Assist Suggestions
          const suggestions = await CCAIService.getAgentSuggestions(data.content, sessionId);
          if (suggestions) {
            socket.emit("agent_assist_suggestions", suggestions);
          } else {
            // If real CCAI Agent Assist isn't configured, we notify the client 
            // so it can fallback to Gemini for "Real AI" suggestions.
            socket.emit("agent_assist_fallback", { content: data.content });
          }

        } catch (error) {
          console.error("CCAI Error:", error);
          socket.emit("error", { message: "CCAI Error: " + (error instanceof Error ? error.message : String(error)) });
        }
      }
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`>>> Server is listening on 0.0.0.0:${PORT}`);
    console.log(`>>> NODE_ENV: ${process.env.NODE_ENV}`);
    console.log(`>>> GCP_PROJECT_ID: ${process.env.GCP_PROJECT_ID || "Not Set"}`);
  });
}

startServer();
