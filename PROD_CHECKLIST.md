# Production Integration Checklist

To move from "Demo Mode" to a fully functional integration, you must complete these manual steps in your own Google Cloud and Salesforce accounts.

## 1. Google Cloud Platform (GCP) Configuration

### Step 1: Enable APIs
Go to the [GCP Console](https://console.cloud.google.com/) and enable:
- **Dialogflow API**
- **Contact Center AI API**
- **Cloud Logging API**

### Step 2: Service Account
1. Create a Service Account (e.g., `ccai-integration-bridge`).
2. Grant these roles:
   - `Dialogflow API Client`
   - `Contact Center AI Editor`
3. Create a **JSON Key** for this service account.
4. Copy the *entire* content of the JSON file and paste it into the **AI Studio Secrets** as `GCP_SERVICE_ACCOUNT_KEY_JSON`.

### Step 3: Dialogflow CX Agent
1. Create a Dialogflow CX Agent.
2. Copy the **Agent ID** (Format: `projects/<ID>/locations/<LOC>/agents/<UUID>`).
3. Add this to AI Studio Secrets as `GCP_AGENT_ID`.

---

## 2. Salesforce Configuration

### Step 1: Enable OAuth Username-Password Flow
1. In Salesforce Setup, go to **OAuth and OpenID Connect Settings**.
2. Enable **Allow OAuth Username-Password Flows**. (This is required for the `jsforce` connection used in this app).

### Step 2: Create a Connected App
1. Go to **App Manager** > **New Connected App**.
2. Enable **OAuth Settings**.
3. Callback URL: `http://localhost:3000/oauth2/callback` (placeholder).
4. Scopes: `Full access (full)` or `Manage user data via APIs (api)`.
5. Save and copy the **Consumer Key** (`SF_CLIENT_ID`) and **Consumer Secret** (`SF_CLIENT_SECRET`).

### Step 3: Security Token
1. If you are not on a trusted network, you need a Security Token.
2. Go to your User Profile > **Settings** > **Reset My Security Token**.
3. You will receive it via email.

---

## 3. AI Studio Secrets Configuration

Go to **Settings > Secrets** in AI Studio and set these exact variables:

| Secret Name | Description |
| :--- | :--- |
| `GCP_PROJECT_ID` | Your GCP Project ID |
| `GCP_SERVICE_ACCOUNT_KEY_JSON` | The full JSON key from Step 1.2 |
| `GCP_AGENT_ID` | The Dialogflow Agent ID from Step 1.3 |
| `SF_LOGIN_URL` | `https://login.salesforce.com` (Use `https://test.salesforce.com` for Sandbox) |
| `SF_USERNAME` | Your Salesforce Username |
| `SF_PASSWORD` | Your Salesforce Password |
| `SF_SECURITY_TOKEN` | Your Salesforce Security Token (Required if IP not allowlisted) |
| `SF_CLIENT_ID` | Consumer Key from Connected App |
| `SF_CLIENT_SECRET` | Consumer Secret from Connected App |

### Common Troubleshooting for `invalid_grant`:
1. **Security Token**: If you are not on a trusted network, you MUST provide the `SF_SECURITY_TOKEN`.
2. **OAuth Settings**: In Salesforce, go to **OAuth and OpenID Connect Settings** and ensure **"Allow OAuth Username-Password Flows"** is enabled.
3. **Sandbox**: If using a Sandbox, you MUST change `SF_LOGIN_URL` to `https://test.salesforce.com`.

---

## 4. Deployment to Cloud Run

1. Click the **Share** button in AI Studio.
2. Once the build is complete, you will get a **Shared App URL**.
3. To deploy to *your own* GCP project:
   - Export the code (Settings > Download ZIP).
   - Run: `gcloud run deploy --source .` in your local terminal.
