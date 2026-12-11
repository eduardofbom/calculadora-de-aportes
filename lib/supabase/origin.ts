export function portfolioOrigin(request: Request): string | null {
  try {
    const received = new URL(request.url);
    const configured = process.env.PORTFOLIO_ORIGIN;
    if (configured) return new URL(configured).origin;
    if (process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1"].includes(received.hostname)) {
      return received.origin;
    }
  } catch {
    return null;
  }
  return null;
}
