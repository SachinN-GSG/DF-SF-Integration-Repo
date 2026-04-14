# CCAI & Salesforce Integration Deployment Guide

This guide provides the actual steps and code snippets required to deploy this integration in a production environment.

## 1. Google Cloud Platform (GCP) Setup

### APIs to Enable
- Dialogflow API
- Contact Center AI (CCAI) API
- Cloud Logging API

### Service Account Permissions
Create a Service Account and grant the following roles:
- `roles/dialogflow.client`: To send messages to Dialogflow CX.
- `roles/contactcenterinsights.editor`: To generate conversation summaries.
- `roles/logging.viewer`: For observability.

### Conversation Profile (Agent Assist)
1. Go to the [Agent Assist Console](https://agentassist.cloud.google.com/).
2. Create a **Conversation Profile**.
3. Enable **Suggestions** (Smart Reply, Article Suggestion).
4. Link your Knowledge Base (FAQ or Documents).

## 2. Salesforce Integration (LWC)

To embed this agent desktop into Salesforce, you should create a Lightning Web Component (LWC) that hosts the application via an `iframe` or direct integration.

### Sample LWC Code (`ccaiAgentDesktop.js`)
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
