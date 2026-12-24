import Link from "next/link";
import "./theme.css";

export const metadata = { title: "Vakil Setu · Crenel", description: "Case preparation for Indian litigation teams" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>
    <header><Link href="/" className="brand"><svg width="40" height="36" viewBox="0 0 44 36" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M2 27h40M5 27V7m34 0v20M5 9Q22 30 39 9M12 16v11m10-8v8m10-11v11M1 32h42"/>
    </svg>Vakil Setu</Link>
    <nav><Link href="/about">About us</Link><Link href="/login">Sign in</Link><Link className="button" href="/register">Register</Link></nav></header>
    <main>{children}</main><footer>Vakil Setu · A product of Crenel</footer>
  </body></html>;
}
