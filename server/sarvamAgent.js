// Real phone calls through Sarvam Voice Agents (instant outbound API). The opening line and
// every fact come from our data, so the agent never invents amounts or dates.

const LANG_NAME = { ta: 'Tamil', hi: 'Hindi', en: 'English' };

const env = () => ({
  key: process.env.SARVAM_AGENT_API_KEY?.trim(),
  org: process.env.SARVAM_ORG_ID?.trim(),
  workspace: process.env.SARVAM_WORKSPACE_ID?.trim(),
  appId: process.env.SARVAM_AGENT_APP_ID?.trim(),
  appVersion: process.env.SARVAM_AGENT_APP_VERSION?.trim(),
  connectionId: process.env.SARVAM_CONNECTION_ID?.trim(),
  agentPhone: process.env.SARVAM_AGENT_PHONE?.trim(),
  to: process.env.DEMO_CALL_TO?.trim(),
});

export const sarvamAgentEnabled = () => Object.values(env()).every(Boolean);

// `opening` is the agent's first line (an identity check); `vars.message` holds the details
// the agent may read out only after the person confirms.
export function buildOutboundBody({ opening, lang, vars }) {
  const e = env();
  const language = LANG_NAME[lang] ?? 'English';
  return {
    app_config: {
      app_id: e.appId,
      app_version: Number(e.appVersion),
      connection_config: { connection_id: e.connectionId, agent_phone_number: e.agentPhone },
      agent_variables: { ...vars, language },
      app_overrides: { initial_bot_message: opening, initial_language_name: language },
    },
    user_config: { user_phone_number: e.to },
  };
}

export async function placeAgentCall(call) {
  const { key, org, workspace } = env();
  const url = `https://apps.sarvam.ai/api/outbounds/v1/orgs/${encodeURIComponent(org)}/workspaces/${encodeURIComponent(workspace)}/outbounds`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'x-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify(buildOutboundBody(call)),
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = Array.isArray(json.detail) ? json.detail.map((d) => d.msg).join('; ') : json.detail ?? json.message;
    throw new Error(`Sarvam outbound ${res.status}: ${detail ?? 'call failed'}`);
  }
  return { id: json.attempt_id };
}
