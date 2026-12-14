import createMiddleware from "next-intl/middleware";
import { routing } from "@i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Skip API routes, Next/Vercel internals and anything with a file extension (icon.svg, logos).
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
