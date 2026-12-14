"use client";

import { createContext, useContext, useEffect, useState, type ReactNode, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, Download, Mail, Menu, MessageCircle, X } from "lucide-react";
import { Brand, Dashboard } from "./dashboard";
import { MarketingButton, MarketingDialog } from "./ui";
import { demoRecipient } from "@/lib/marketing-data";
import { useBackend } from "@/components/BackendProvider";
import { buildSalesWhatsappUrl, fetchSalesConfig, type SalesWhatsappConfig } from "@/lib/salesWhatsapp";
import "@/styles/marketing.css";

const DemoContext = createContext<(plan?: string) => void>(() => {});
export const useDemo = () => useContext(DemoContext);

const nav = [
  { label: "Features", to: "/features" },
  { label: "About", to: "/about" },
  { label: "Pricing", to: "/pricing" },
  { label: "Security", to: "/security" },
  { label: "Contact", to: "/contact" },
] as const;

const recipient = demoRecipient;

export function Site({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { login, user } = useBackend();

  const [menu, setMenu] = useState(false);
  const [demo, setDemo] = useState(false);
  const [plan, setPlan] = useState("Pilot demo");
  const [email, setEmail] = useState("");
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState("");
  const [signin, setSignin] = useState(false);
  const [loginEmail, setLoginEmail] = useState("elena.r@alderhouse.ch");
  const [loginPassword, setLoginPassword] = useState("Vorvik2026!");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [salesCfg, setSalesCfg] = useState<SalesWhatsappConfig>({
    whatsappNumber: "+94743679332",
    defaultPrompt:
      "Hi VORWIK team! I would like to talk to sales about VORWIK PMS ({package}) for {hotel} ({rooms} rooms).",
  });

  useEffect(() => {
    fetchSalesConfig().then(setSalesCfg);
  }, []);

  const salesWaHref = buildSalesWhatsappUrl(salesCfg, { packageName: plan });

  function openDemo(selected?: string) {
    setPlan(selected ?? "Pilot demo");
    setReady(false);
    setDemo(true);
    setMenu(false);
  }

  function submitDemo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = `Hello VORWIK,\n\nI’d like to arrange a ${plan}.\n\nName: ${String(
      data.get("name")
    )}\nEmail: ${String(data.get("email"))}\nHotel: ${String(
      data.get("hotel")
    )}\nRooms: ${String(
      data.get("rooms")
    )}\n\nPlease contact me to arrange a walkthrough.`;
    setDraft(text);
    setReady(true);
  }

  function downloadRequest() {
    const blob = new Blob([draft], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "vorwik-demo-request.txt";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleWorkspaceLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      await login(loginEmail, loginPassword);
      setSignin(false);
      router.push("/overview");
    } catch {
      setLoginError(
        "Could not reach identity-service — you can still open the PMS workspace directly below."
      );
    } finally {
      setLoginLoading(false);
    }
  }

  return (
    <div className="marketing-site">
      <DemoContext.Provider value={openDemo}>
        <header className="navbar">
          <div className="container-shell nav-inner">
            <Link href="/" aria-label="VORWIK home">
              <Brand />
            </Link>
            <nav className="nav-links" aria-label="Main navigation">
              {nav.map((item) => (
                <Link
                  href={item.to}
                  key={item.to}
                  aria-current={pathname === item.to ? "page" : undefined}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="nav-actions">
              {user ? (
                <Link href="/overview" className="mk-btn mk-btn-ghost sign-in text-xs">
                  Open PMS
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              ) : (
                <Link href="/login" className="mk-btn mk-btn-ghost sign-in text-xs">
                  Sign In
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              )}
              <Link
                href="/signup"
                className="mk-btn mk-btn-marketing desktop-demo h-10 px-4 text-[11px]"
              >
                Launch Your Hotel
                <ArrowUpRight className="h-3 w-3" />
              </Link>
              <MarketingButton
                variant="ghost"
                size="icon"
                className="mobile-trigger"
                aria-label={menu ? "Close menu" : "Open menu"}
                aria-expanded={menu}
                onClick={() => setMenu(!menu)}
              >
                {menu ? <X /> : <Menu />}
              </MarketingButton>
            </div>
          </div>

          {menu && (
            <nav className="mobile-menu" aria-label="Mobile navigation">
              {nav.map((item) => (
                <Link href={item.to} key={item.to} onClick={() => setMenu(false)}>
                  {item.label}
                </Link>
              ))}
              <Link
                href="/signup"
                onClick={() => setMenu(false)}
                className="mk-btn mk-btn-marketing"
              >
                Launch Your Hotel
                <ArrowRight />
              </Link>
              <Link
                href="/login"
                onClick={() => setMenu(false)}
                className="mk-btn mk-btn-ghost"
              >
                Sign In to Workspace
              </Link>
            </nav>
          )}
        </header>

        {children}

        <section className="final-cta">
          <div className="container-shell">
            <div className="cta-banner">
              <div>
                <h2>
                  Bring calm precision
                  <br />
                  to your front desk.
                </h2>
                <p>A more considered way to run your hotel starts here.</p>
              </div>
              <form
                className="cta-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  openDemo();
                }}
              >
                <label className="sr-only" htmlFor="cta-email">
                  Work email
                </label>
                <input
                  id="cta-email"
                  className="field"
                  type="email"
                  placeholder="Your work email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <MarketingButton variant="marketing" type="submit" className="text-xs">
                  Schedule Demo
                  <ArrowRight />
                </MarketingButton>
              </form>
            </div>
          </div>
        </section>

        <footer className="footer">
          <div className="container-shell">
            <div className="footer-grid">
              <div>
                <Link href="/">
                  <Brand />
                </Link>
                <p>
                  Hospitality, Reimagined.
                  <br />
                  Independently developed cloud hotel PMS in Sri Lanka.
                </p>
              </div>
              <div>
                <h4>Product</h4>
                <div className="footer-links">
                  <Link href="/features">Features</Link>
                  <Link href="/pricing">Pricing</Link>
                  <Link href="/onboarding-process">Product Demo &amp; Onboarding</Link>
                  <Link href="/quotation-template">Quotation Template</Link>
                </div>
              </div>
              <div>
                <h4>Company</h4>
                <div className="footer-links">
                  <Link href="/about">About VORWIK</Link>
                  <Link href="/about#founder">Founder</Link>
                  <Link href="/contact">Contact</Link>
                </div>
              </div>
              <div>
                <h4>Trust</h4>
                <div className="footer-links">
                  <Link href="/security">Trust &amp; Security</Link>
                  <Link href="/privacy">Privacy Policy (Draft)</Link>
                  <Link href="/terms">Terms of Service (Draft)</Link>
                  <Link href="/refund-policy">Refund Policy (Draft)</Link>
                  <Link href="/data-policy">Data Policy (Draft)</Link>
                </div>
              </div>
              <div>
                <h4>Support</h4>
                <div className="footer-links">
                  <Link href="/contact?type=Technical+Support">Help &amp; Support</Link>
                  <Link href="/contact?type=Product+Demonstration">Request a Demo</Link>
                  <a href={salesWaHref} target="_blank" rel="noopener noreferrer">
                    Talk to Sales (WhatsApp)
                    <ArrowUpRight className="ml-1 inline h-2.5 w-2.5" />
                  </a>
                  <a href={`mailto:${recipient}`}>
                    Email Founder
                    <ArrowUpRight className="ml-1 inline h-2.5 w-2.5" />
                  </a>
                </div>
              </div>
            </div>
            <div className="footer-bottom">
              <span>© {new Date().getUTCFullYear()} VORWIK. All rights reserved.</span>
              <span>Made for hospitality. Built with care.</span>
              <span className="live-status">
                <span className="status-dot" />
                Live Sync: OK
              </span>
            </div>
          </div>
        </footer>

        {/* Demo Request Dialog */}
        <MarketingDialog open={demo} onOpenChange={setDemo} className="demo-dialog">
          {!ready ? (
            <>
              <Brand />
              <h2 className="mt-4 text-[25px] font-medium">Let’s meet your hotel.</h2>
              <p className="mt-1 text-xs text-[#5A605C]">
                A personal walkthrough, built around your property and your team.
              </p>
              <a
                href={salesWaHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#066839] text-white px-4 py-2.5 text-xs font-semibold hover:bg-[#0f5132] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Chat Directly with Sales on WhatsApp ({salesCfg.whatsappNumber})
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <form className="demo-form mt-4" onSubmit={submitDemo}>
                <label>
                  Your name
                  <input
                    className="field"
                    name="name"
                    autoComplete="name"
                    placeholder="Alex Morgan"
                    required
                  />
                </label>
                <label>
                  Work email
                  <input
                    className="field"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@yourhotel.com"
                    defaultValue={email}
                    required
                  />
                </label>
                <div className="form-row">
                  <label>
                    Hotel or collection
                    <input className="field" name="hotel" placeholder="Your hotel name" required />
                  </label>
                  <label>
                    Number of rooms
                    <input
                      className="field"
                      name="rooms"
                      type="number"
                      min="1"
                      max="100000"
                      placeholder="40"
                      required
                    />
                  </label>
                </div>
                <p className="form-note">
                  {plan} · Your request opens as an email draft for you to send.
                </p>
                <MarketingButton variant="marketing" type="submit">
                  Prepare demo request
                  <ArrowRight />
                </MarketingButton>
              </form>
            </>
          ) : (
            <>
              <span className="success-icon">
                <Check />
              </span>
              <h2 className="text-[25px] font-medium">Your introduction is ready.</h2>
              <p className="mt-1 text-xs text-[#5A605C]">
                Send your prepared email to arrange a personal walkthrough. Your request has not
                been sent yet.
              </p>
              <div className="mt-4 grid gap-3">
                <a
                  href={buildSalesWhatsappUrl(salesCfg, { packageName: plan, notes: draft })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mk-btn mk-btn-marketing"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send via WhatsApp ({salesCfg.whatsappNumber})
                </a>
                <a
                  className="mk-btn mk-btn-quiet"
                  href={`mailto:${recipient}?subject=${encodeURIComponent(
                    `VORWIK ${plan} request`
                  )}&body=${encodeURIComponent(draft)}`}
                >
                  <Mail />
                  Open email draft
                </a>
                <MarketingButton variant="quiet" onClick={downloadRequest}>
                  <Download />
                  Download request
                </MarketingButton>
              </div>
              <p className="form-note mt-3">
                If your email app doesn’t open, download the request and email it to {recipient}.
              </p>
            </>
          )}
        </MarketingDialog>

        {/* Sign In to Live VORWIK PMS Workspace Dialog */}
        <MarketingDialog open={signin} onOpenChange={setSignin} className="demo-dialog">
          <Brand />
          <h2 className="mt-4 text-[25px] font-medium">Sign in to VORWIK PMS.</h2>
          <p className="mt-1 text-xs text-[#5A605C]">
            Authenticate via first-party JWT + Argon2id or explore the live dashboard directly.
          </p>
          <form className="demo-form mt-4" onSubmit={handleWorkspaceLogin}>
            <label>
              Staff email
              <input
                className="field"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
              />
            </label>
            <label>
              Password
              <input
                className="field"
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
              />
            </label>
            {loginError && (
              <p className="rounded-md bg-[#FEECEB] px-3 py-2 text-[11px] text-[#7A160E]">
                {loginError}
              </p>
            )}
            <div className="grid gap-2 pt-1">
              <MarketingButton variant="marketing" type="submit" disabled={loginLoading}>
                {loginLoading ? "Signing in..." : "Sign In & Open Workspace"}
                <ArrowRight />
              </MarketingButton>
              <Link
                href="/overview"
                onClick={() => setSignin(false)}
                className="mk-btn mk-btn-quiet"
              >
                Preview PMS Without Sign-In
                <ArrowUpRight />
              </Link>
            </div>
          </form>
        </MarketingDialog>
      </DemoContext.Provider>
    </div>
  );
}

export function WorkspaceDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <MarketingButton variant="quiet" onClick={() => setOpen(true)}>
        Explore Live Workspace
        <ArrowUpRight />
      </MarketingButton>
      <MarketingDialog open={open} onOpenChange={setOpen} className="workspace-dialog">
        <h2 className="text-lg font-medium">A day at The Alder House</h2>
        <p className="mb-4 text-xs text-[#5A605C]">
          Interactive sample workspace · Sample guest and property data
        </p>
        <Dashboard interactive />
        <div className="workspace-actions">
          <p>Welcome Marcus Vance by selecting “Check in” in his reservation.</p>
          <Link
            href="/overview"
            onClick={() => setOpen(false)}
            className="mk-btn mk-btn-marketing"
          >
            Open Full VORWIK PMS
            <ArrowRight />
          </Link>
        </div>
      </MarketingDialog>
    </>
  );
}

export function PageIntro({
  label,
  title,
  text,
}: {
  label: string;
  title: string;
  text: string;
}) {
  return (
    <div className="page-intro container-shell">
      <div className="section-label">{label}</div>
      <h1>{title}</h1>
      <p>{text}</p>
    </div>
  );
}
