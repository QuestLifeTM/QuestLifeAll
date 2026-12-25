function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

const copy = {
  verify: {
    title: "Verify your email",
    preview: "Confirm your QuestLife Admin email address.",
    body: "Enter this code on the QuestLife Admin setup page to confirm this email address is yours.",
  },
  reset: {
    title: "Reset your password",
    preview: "Reset your QuestLife password.",
    body: "Enter this code on the QuestLife Admin reset page to choose a new password.",
  },
};

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    "\"": "&quot;",
  })[character] ?? character);
}

/** The code always comes from Supabase Auth and contains digits only. */
export async function sendCodeEmail(to: string, code: string, purpose: keyof typeof copy) {
  if (!/^\d{6,10}$/.test(code)) throw new Error("Unexpected verification code format");
  const content = copy[purpose];
  // Match the existing QuestLife recovery email's layout, typography, and blue accent.
  const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
  <body style="margin:0;background:#f7f7f4;color:#171214;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
    <span style="display:none!important;max-height:0;overflow:hidden;opacity:0">${escapeHtml(content.preview)}</span>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:36px 16px"><tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
        <tr><td style="padding:34px 34px 12px">
          <div style="color:#4da8ff;font-size:13px;font-weight:800;letter-spacing:.7px;text-transform:uppercase">QuestLife</div>
          <h1 style="margin:18px 0 14px;color:#171214;font-size:28px;line-height:34px">${escapeHtml(content.title)}</h1>
          <p style="margin:0;color:#50474b;font-size:16px;line-height:24px">${escapeHtml(content.body)}</p>
        </td></tr>
        <tr><td style="padding:24px 34px 18px">
          <div style="padding:15px 22px;border-radius:14px;background:#eef4fb;color:#171214;text-align:center;font-size:30px;font-weight:700;letter-spacing:6px;line-height:36px;font-family:ui-monospace,Menlo,Consolas,monospace">${code}</div>
        </td></tr>
        <tr><td style="padding:8px 34px 34px"><p style="margin:0;color:#82767a;font-size:12px;line-height:18px">This code expires soon and works once. Never share it. If you did not request this, you can safely ignore this email.</p></td></tr>
      </table>
    </td></tr></table>
  </body>
</html>`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${requiredEnv("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: requiredEnv("EMAIL_FROM"),
      to: [to],
      subject: `QuestLife — ${content.title}`,
      html,
      text: `${content.body}\n\n${code}\n\nThis code expires soon and works once. Never share it.`,
    }),
  });
  if (!response.ok) throw new Error(`Resend rejected the email (${response.status})`);
}
