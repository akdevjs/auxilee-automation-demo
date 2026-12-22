# Prompt for ChatGPT in Chrome — demo Resend setup

Copy this prompt:

```text
Help me configure Resend for my personal Auxilee automation demonstration. Use only my own Resend account and the Free plan. Do not change Auxilee's production accounts, DNS or website. Do not purchase a domain, upgrade, add billing, or send any emails yet.

1. Open Resend and help me sign in or create my personal account. Let me personally complete authentication and any required agreements.
2. Confirm the Free plan and report its current sending limits.
3. For sending to multiple demo subscribers, use a domain/subdomain I already own and am authorized to use. Show me the verification DNS records. Do not overwrite existing mail/MX records or modify any production Auxilee DNS.
4. If I have no verified domain available, use onboarding@resend.dev for a first test only and clearly report which account-owner email is allowed to receive that test. Do not claim resend.dev can send to everyone.
5. Guide me to create an API key named auxilee-automation-demo with Sending access, restricted to the demo sending domain when possible. I will personally create/copy the key.
6. Help me save the key as RESEND_API_KEY in F:\Auxilee\test\.env.local. If you cannot edit local files, guide me to paste it there myself. Never put the key in chat, screenshots, reports or Git.
7. Report the safe, non-secret configuration:
   - Resend account email
   - Verified sending domain, or test-only sender limitation
   - Suggested NEWSLETTER_FROM_EMAIL in Name <email> format
   - Optional NEWSLETTER_REPLY_TO_EMAIL
   - Whether NEWSLETTER_TEST_RECIPIENT must restrict sends to my own email

The Next.js backend will create the branded Hi [Name] template, subscriber selection, unsubscribe links and automatic sending. No Resend template, contact import, Broadcast or manual Send Email action is needed. Keep sending disabled until the developer verifies the configuration.
```
