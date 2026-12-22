export interface BriefingEmail {
  name: string; title: string; description: string; date: string;
  url: string; image?: string; unsubscribeUrl: string; footer?: string;
}
export const escapeEmailHtml = (value: string) => value.replace(/[&<>"']/g, (char) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

export function renderBriefingEmail(input: BriefingEmail) {
  const e = escapeEmailHtml;
  const name = input.name.trim() || "there";
  const description = input.description.slice(0, 600);
  const date = new Intl.DateTimeFormat("en-US", {dateStyle:"long",timeZone:"UTC"})
    .format(new Date(input.date + "T12:00:00Z"));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${e(input.title)}</title></head>
<body style="margin:0;background:#f4f3ef;font-family:Arial,Helvetica,sans-serif;color:#17243b">
<div style="display:none;max-height:0;overflow:hidden">${e(input.title)} — your new event briefing from Auxilee.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f3ef"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="padding:28px 32px;background:#071522;color:#ffffff"><p style="margin:0;font-size:25px;letter-spacing:3px">AUXILEE</p><p style="margin:12px 0 0;color:#d39829;font-size:11px;letter-spacing:2px;text-transform:uppercase">The Auxilee briefing · Demo</p></td></tr>
${input.image?.startsWith("https://") ? `<tr><td><img src="${e(input.image)}" alt="" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr>` : ""}
<tr><td style="padding:32px"><p style="margin:0 0 22px;font-size:16px;line-height:26px">Hi ${e(name)},</p>
<p style="margin:0 0 12px;font-size:14px;color:#617083">${e(date)}</p>
<h1 style="margin:0 0 20px;font-size:28px;line-height:36px;font-weight:600">${e(input.title)}</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:27px">We’ve put together a new event briefing for you.</p>
<p style="margin:0 0 28px;font-size:15px;line-height:26px;color:#536176">${e(description)}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:28px;background:#cd9124"><a href="${e(input.url)}" style="display:inline-block;padding:16px 25px;color:#071522;font-size:14px;font-weight:bold;text-decoration:none">Read the event summary →</a></td></tr></table>
<p style="margin:25px 0 0;font-size:14px;line-height:24px;color:#536176">Read the full summary online and download the PDF whenever you need it.</p>
<p style="margin:24px 0 0;font-size:15px;line-height:25px">Best,<br>The Auxilee team</p></td></tr>
<tr><td style="padding:24px 32px;background:#edf0f3;font-size:12px;line-height:20px;color:#637084">You’re receiving this because you subscribed to Auxilee updates.<br>This is a demonstration from DreamXtechnology.
${input.footer ? `<br>${e(input.footer)}` : ""}
<br><a href="${e(input.unsubscribeUrl)}" style="color:#173b73;text-decoration:underline">Unsubscribe from these updates</a></td></tr></table></td></tr></table></body></html>`;
  const text = `Hi ${name},\n\n${input.title}\n${date}\n\nWe’ve put together a new event briefing for you.\n\n${description}\n\nRead the event summary and download the PDF:\n${input.url}\n\nBest,\nThe Auxilee team\n\nDemonstration from DreamXtechnology.\n${input.footer || ""}\nUnsubscribe: ${input.unsubscribeUrl}`;
  return { html, text };
}
