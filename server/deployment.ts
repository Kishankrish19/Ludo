type Environment = Record<string, string | undefined>;

// Render terminates TLS before proxying HTTP and WebSocket traffic to Node.
export function deployment(env: Environment) {
  const render = env.RENDER === "true";
  const production = render || env.NODE_ENV === "production";
  const rawOrigin =
    env.APP_ORIGIN?.trim() ||
    (render &&
      (env.RENDER_EXTERNAL_URL?.trim() ||
        (env.RENDER_EXTERNAL_HOSTNAME &&
          "https://" + env.RENDER_EXTERNAL_HOSTNAME)));
  let origin: string | undefined;
  if (rawOrigin || production) {
    const url = rawOrigin && URL.parse(rawOrigin);
    if (
      !url ||
      (url.protocol !== "https:" && (production || url.protocol !== "http:")) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      throw Error(
        "Set APP_ORIGIN to the public HTTPS origin without a path (or use Render's default URL).",
      );
    origin = url.origin;
  }
  const temporary = render && !env.DATABASE_URL;
  const mail = !!(env.SMTP_URL?.trim() && env.MAIL_FROM?.trim());
  if (production) {
    if (!env.DATABASE_URL && (!render || env.REQUIRE_DATABASE === "true"))
      throw Error("Set DATABASE_URL to the PostgreSQL connection URL.");
    if (!render && env.SECURE_COOKIE !== "true")
      throw Error("Set SECURE_COOKIE=true for HTTPS.");
    if (!render && !mail)
      throw Error("Set SMTP_URL and MAIL_FROM for account email.");
  }
  return {
    render,
    production,
    origin,
    temporary,
    emailEnabled: !production || (!temporary && mail),
    host: render ? "0.0.0.0" : env.HOST || "127.0.0.1",
    port: Number(env.PORT || (render ? 10000 : 3000)),
    trustProxy: render || env.TRUST_PROXY === "1",
  };
}
