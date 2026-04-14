# CCAI & Salesforce Integration Deployment Guide

This application is a full-stack integration bridge between Google Cloud CCAI (Dialogflow CX, Agent Assist) and Salesforce CRM.

## 1. Current Deployment State (AI Studio)

Your application is currently running in a **Development Preview** environment provided by AI Studio.

*   **App URL**: The URL you see in your browser is a temporary development instance.
*   **Persistence**: Changes you make in the editor are saved to this instance.
*   **Secrets**: API keys and credentials are managed via the **Settings > Secrets** menu in AI Studio.

## 2. Component Architecture

| Component | Technology | Role |
| :--- | :--- | :--- |
| **Frontend** | React 19 + Vite | The Agent Desktop UI (Salesforce Console style). |
| **Backend** | Node.js + Express | Middleware handling real-time events and API proxying. |
| **Real-time** | Socket.IO | Bidirectional bridge for chat and Agent Assist events. |
| **CCAI Service** | Google Cloud SDK | Direct integration with Dialogflow CX and Insights. |
| **CRM Service** | JSForce | Direct integration with Salesforce REST APIs. |

## 3. How to Deploy (Step-by-Step)

### Option A: Share via AI Studio (Easiest)
This is the fastest way to get a live, shareable URL for your demo.

1.  Click the **Share** button in the top right corner of AI Studio.
2.  Follow the prompts to create a shared build.
3.  AI Studio will deploy your app to a stable **Cloud Run** instance.
4.  You will receive a **Shared App URL** (e.g., `https://ais-pre-...run.app`).
5.  **Important**: Ensure all required Secrets (GCP Keys, Salesforce Credentials) are configured in the Settings before sharing.

### Option B: Deploy to your own Google Cloud Project
For full production control, you can export the code and deploy it yourself.

1.  **Export Code**: Go to **Settings > Export to GitHub** or **Download ZIP**.
2.  **GCP Setup**:
    *   Enable **Dialogflow API** and **Contact Center AI API**.
    *   Create a Service Account with `Dialogflow API Client` and `Contact Center AI Editor` roles.
3.  **Deploy to Cloud Run**:
    ```bash
    gcloud run deploy ccai-salesforce-bridge --source . --env-vars-file .env.yaml
    ```
4.  **Salesforce Setup**:
    *   Create a **Connected App** in Salesforce to get Client ID/Secret.
    *   Create a **Lightning Web Component (LWC)** to host the app in an `iframe` (see code below).

## 4. Salesforce Integration (LWC)
... (rest of the file remains same)
```javascript
import { LightningElement, api, wire } from 'lwc';
import { getRecord } from 'lightning/uiRecordApi';

const FIELDS = ['Contact.Name', 'Contact.Email'];

export default class CcaiAgentDesktop extends LightningElement {
    @api recordId; // Automatically populated by Salesforce

    @wire(getRecord, { recordId: '$recordId', fields: FIELDS })
    contact;

    get desktopUrl() {
        // Replace with your deployed App URL
        return `https://your-ccai-app.com?contactId=${this.recordId}`;
    }
}
```

### Sample LWC Template (`ccaiAgentDesktop.html`)
```html
<template>
    <lightning-card title="CCAI Agent Assist" icon-name="standard:bot">
        <div class="slds-p-around_none" style="height: 600px;">
            <iframe 
                src={desktopUrl} 
                width="100%" 
                height="100%" 
                style="border:none;"
                allow="microphone; camera">
            </iframe>
        </div>
    </lightning-card>
</template>
```

## 3. Middleware Deployment (Node.js)

The middleware (this Express app) should be deployed to a containerized environment like **Google Cloud Run**.

### Environment Variables
Ensure the following are set in your production environment:
- `GCP_PROJECT_ID`
- `GCP_LOCATION`
- `GCP_AGENT_ID`
- `GCP_SERVICE_ACCOUNT_KEY_JSON` (The full JSON string from your SA key file)

## 4. Re-platforming Considerations

- **Scalability**: Use **Redis** for Socket.io session affinity if deploying multiple instances.
- **Security**: Implement **JWT** validation between Salesforce and the middleware.
- **Voice Integration**: For voice, use **Dialogflow CX Phone Gateway** and integrate with Salesforce via **CTI (Computer Telephony Integration)**.
