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

  app.use(express.json());

  // Real Salesforce Connection Helper
  const getSalesforceConnection = async () => {
    const conn = new jsforce.Connection({
      loginUrl: process.env.SF_LOGIN_URL || "https://login.salesforce.com"
    });
    
    if (process.env.SF_USERNAME && process.env.SF_PASSWORD) {
      await conn.login(
        process.env.SF_USERNAME, 
        process.env.SF_PASSWORD + (process.env.SF_SECURITY_TOKEN || "")
      );
      return conn;
    }
    return null;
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
      res.json({
        Id: req.params.id,
        Name: "John Doe (Demo)",
        Email: "john.doe@example.com",
        Phone: "+1 (555) 123-4567",
        Account: { Name: "Global Solutions Group" },
        Customer_Status__c: "Gold",
      });
    } catch (error) {
      console.error("Salesforce API Error:", error);
      res.status(500).json({ error: "Failed to fetch Salesforce data" });
    }
  });

  // WebSocket Chat Logic with CCAI Integration
  io.on("connection", (socket) => {
    const sessionId = socket.id; // Using socket ID as session ID for demo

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
          // Real Dialogflow CX Call
          const dfResponse = await CCAIService.detectIntent(data.content, sessionId);
          
          // Broadcast Dialogflow response if any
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
          socket.emit("agent_assist_suggestions", suggestions);

        } catch (error) {
          console.error("CCAI Error:", error);
          const errorMessage = error instanceof Error ? error.message : "CCAI Integration Error. Check GCP credentials.";
          socket.emit("error", { message: errorMessage });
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
