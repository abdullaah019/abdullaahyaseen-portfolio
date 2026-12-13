/**
 * POST /api/subscribe  { email, website }
 *
 * Passes a newsletter signup to Kit's free form endpoint, so the browser only
 * ever talks to this site and the security headers stay strict.
 *
 * Needs one environment variable in Vercel: KIT_FORM_ID (the number from the
 * Kit form's HTML embed). Until it is set, this returns 503 and the page says
 * signups aren't switched on yet.
 */
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "method" });
  }

  const body = typeof req.body === "object" && req.body ? req.body : {};
  const email = String(body.email || "").trim().toLowerCase();

  // Honeypot: bots fill the hidden field. Pretend it worked.
  if (body.website) return res.status(200).json({ ok: true });

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ ok: false, error: "email" });
  }

  const formId = process.env.KIT_FORM_ID;
  if (!formId || !/^\d+$/.test(formId)) {
    return res.status(503).json({ ok: false, error: "not_configured" });
  }

  try {
    const kit = await fetch(`https://app.kit.com/forms/${formId}/subscriptions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({ email_address: email }).toString(),
    });
    if (!kit.ok) {
      console.error("Kit signup failed", kit.status);
      return res.status(502).json({ ok: false, error: "upstream" });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Kit signup error", err && err.message);
    return res.status(502).json({ ok: false, error: "upstream" });
  }
};
