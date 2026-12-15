import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "@i18n/routing";

const intl = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const response = intl(request);
  // Its redirect from /es?… to /?… re-encodes the query: put the commas back, as toQueryString does (every "%2C" was a comma).
  const location = response.headers.get("location");
  if (location) response.headers.set("location", location.replaceAll("%2C", ","));
  return response;
}

export const config = {
  // Skip API routes, Next/Vercel internals and anything with a file extension (icon.svg, logos).
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
