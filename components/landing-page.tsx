"use client";

import Link from "next/link";
import Image from "next/image";
import { Barlow, Barlow_Semi_Condensed } from "next/font/google";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, MotionConfig, useScroll, useTransform, useReducedMotion, useSpring, useMotionValueEvent, type MotionStyle, type MotionValue } from "framer-motion";
import {
  ChevronDown, ChevronUp, CheckCircle2, Bell, Receipt,
  Building2, Menu, X, ArrowRight, TrendingUp,
  FileText, Users, Phone, Loader2, BarChart3, CalendarClock
} from "lucide-react";
import { createSupabaseBrowser } from "@/lib/supabase";

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const condensed = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-cond" });

// ─── Highway styles ──────────────────────────────────────────────────────────
// ink #181b1f · road #2a2d32 · sign green #0d5f40 · marking gold #f5b800 · concrete #edf0f1

const cond = "font-[family-name:var(--font-cond)]";
const h2 = `${cond} text-4xl md:text-6xl font-extrabold leading-none`;
const sign = "bg-[#0d5f40] text-white rounded-3xl border-[6px] border-white outline outline-4 outline-[#0d5f40]";
const btn = "inline-flex items-center justify-center gap-2 rounded-[10px] border-[3px] px-7 py-3 font-bold whitespace-nowrap transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5b800]";
const btnGold = `${btn} border-[#181b1f] bg-[#f5b800] text-[#181b1f] hover:-translate-y-0.5`;
const field = "w-full rounded-[10px] border-2 border-[#d5dade] bg-white px-4 py-3 text-[#181b1f] placeholder-gray-400 focus:outline-none focus:border-[#0d5f40] focus:ring-2 focus:ring-[#0d5f40]/20";

// Presentation-only lookups, matched to the data by position
const documentCodes = ["LL", "DL", "RC", "INS", "PUC", "FIT", "BDG"];
const stepIcons = [Users, CalendarClock, Bell, TrendingUp];
const navLinks = [
  { href: "#features", label: "Features", id: "features" },
  { href: "#pricing", label: "Pricing", id: "pricing" },
  { href: "#faq", label: "FAQ", id: "faq" },
];

// Prices and message limits as printed on the MotoAdmin pamphlet. The first two are one plan, two ways to pay.
const businessItems = ["Full Customer CRM", "Document Tracking (All Types)", "Invoice & Billing", "Revenue Dashboard", "No Setup Fees"];

const plans = [
  {
    name: "Pay once a year",
    badge: "Best choice",
    tagline: "₹1,000 a month. You save ₹7,440.",
    price: "₹12,000",
    per: "/year",
    href: null,
    items: ["12,000 WhatsApp Alerts a Year", "No Monthly or Daily Limit", ...businessItems],
    card: "bg-[#f5b800] text-[#181b1f]",
    accent: "",
    button: "border-[#181b1f] bg-[#181b1f] text-white",
  },
  {
    name: "Pay every month",
    badge: null,
    tagline: "₹19,440 in a year.",
    price: "₹1,620",
    per: "/mo",
    href: null,
    items: ["1,000 WhatsApp Alerts a Month", "No Daily Limit", ...businessItems],
    card: "bg-white text-[#181b1f]",
    accent: "text-[#0d5f40]",
    button: "border-[#181b1f] bg-[#f5b800] text-[#181b1f]",
  },
  {
    name: "Enterprise",
    badge: null,
    tagline: "For multi-branch chains.",
    price: "Custom",
    per: null,
    href: "mailto:connect@deboistech.in?subject=MotoAdmin Enterprise Enquiry",
    items: ["Everything in Business", "Multiple Branch Management", "Super Admin Dashboard", "Full Data Isolation", "Custom Integrations", "Dedicated Account Manager"],
    card: "bg-[#181b1f] text-white",
    accent: "text-[#f5b800]",
    button: "border-[#f5b800] bg-[#f5b800] text-[#181b1f]",
  },
];

// ─── Data ────────────────────────────────────────────────────────────────────

const features = [
  {
    icon: <Users className="w-5 h-5" />,
    title: "Customer CRM",
    desc: "Searchable records of every customer — contacts, services, and history at a glance.",
  },
  {
    icon: <FileText className="w-5 h-5" />,
    title: "Document Tracking",
    desc: "Track LL, DL, RC, Insurance, PUC, Fitness & Badge with colour-coded status badges.",
  },
  {
    icon: <Bell className="w-5 h-5" />,
    title: "WhatsApp Alerts",
    desc: "Automated reminders before documents expire — driving repeat business on autopilot.",
  },
  {
    icon: <Receipt className="w-5 h-5" />,
    title: "Invoicing",
    desc: "Generate professional invoices and track paid & outstanding amounts in real time.",
  },
  {
    icon: <BarChart3 className="w-5 h-5" />,
    title: "Revenue Dashboard",
    desc: "Monitor sales, outstanding payments, and performance — no spreadsheets needed.",
  },
  {
    icon: <Building2 className="w-5 h-5" />,
    title: "Multi-Branch",
    desc: "Manage multiple locations under one Super Admin with complete data isolation.",
  },
];

const documents = [
  "Learner's Licence",
  "Driving Licence",
  "Vehicle RC",
  "Insurance",
  "PUC",
  "Fitness Certificate",
  "Badge",
];

const howItWorks = [
  {
    step: "01",
    title: "Add Customer",
    desc: "Enter customer details and the services they purchased.",
  },
  {
    step: "02",
    title: "Set Expiry Dates",
    desc: "Save the expiry date of each licence and vehicle document.",
  },
  {
    step: "03",
    title: "Auto-Track",
    desc: "MotoAdmin monitors every document expiry and sends WhatsApp reminders.",
  },
  {
    step: "04",
    title: "Grow Revenue",
    desc: "Customers return to renew. Record the sale, invoice, repeat.",
  },
];

const faqs = [
  {
    q: "What exactly does MotoAdmin do?",
    a: "MotoAdmin is a CRM and document reminder platform built specifically for driving school operators. You can add customers, record the services you sold them, track when their documents (LL, DL, RC, Insurance, PUC, etc.) are about to expire, and automatically send WhatsApp reminders to bring them back for renewal.",
  },
  {
    q: "How do the WhatsApp renewal reminders work?",
    a: "MotoAdmin runs automated background jobs that check document expiry dates daily. When a document is approaching its expiry, a WhatsApp message is automatically sent to your customer reminding them to renew — no manual action needed from you.",
  },
  {
    q: "Which documents can I track?",
    a: "You can track Learner's Licence (LL), Driving Licence (DL), Vehicle Registration Certificate (RC), Vehicle Insurance, PUC Certificate, Fitness Certificate, and Badge — with status badges showing active, expiring soon, or expired.",
  },
  {
    q: "Is there a free plan or trial?",
    a: "Contact us if you want a trial. Otherwise, the costing is in the Pricing section above. For chains managing multiple branches, contact us for a custom enterprise quote.",
  },
  {
    q: "Can I manage multiple branches?",
    a: "Yes. Our Enterprise plan lets you manage multiple driving school branches under one Super Admin account, with complete data isolation between branches. Contact us for a custom plan.",
  },
  {
    q: "Is my data secure?",
    a: "Absolutely. All data is protected using Row-Level Security (RLS) at the database level. Every driving school's data is completely isolated — no one else can access your records.",
  },
];

const jsonLdFaq = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

const jsonLdOrg = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "MotoAdmin",
  url: "https://motoadmin.in",
  logo: "https://motoadmin.in/logo.png",
  sameAs: [
    "https://twitter.com/motoadmin",
    "https://linkedin.com/company/motoadmin",
  ],
};

// ─── Roads ────────────────────────────────────────────────────────────────────
// Ground, rails and lane patterns are in globals.css; scrolling shifts their background position.

// Sideways road: ground, rail, asphalt, rail, ground
function RoadStrip({ x }: { x: MotionValue<string> }) {
  return (
    <div aria-hidden="true">
      <motion.div style={{ backgroundPositionX: x }} className="roadside-strip h-9 md:h-11" />
      <motion.div style={{ backgroundPositionX: x }} className="rail-x h-3" />
      <motion.div style={{ backgroundPositionX: x }} className="lane-x h-14 md:h-20" />
      <motion.div style={{ backgroundPositionX: x }} className="rail-x h-3" />
      <motion.div style={{ backgroundPositionX: x }} className="roadside-strip [background-position-y:-40px] h-9 md:h-11" />
    </div>
  );
}

// A fixed place on the pricing board that its card rises into. Pinned: the section's scroll brings the
// cards up one after another. Otherwise each card rises as its own place scrolls into view.
function PlanSlot({ index, progress, children }: { index: number; progress: MotionValue<number>; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress: own } = useScroll({ target: ref, offset: ["start end", `start ${90 - index * 15}%`] });
  const rise = useTransform(progress, (p) => `${(1 - clamp01((p * 3 - index) / 0.8)) * 100}vh`);
  const flow = useTransform(own, (p) => reduce ? "0px" : `${(1 - p) * 24}vh`);
  const fade = useTransform(own, (p) => reduce ? 1 : p);
  return (
    <div ref={ref} className="min-h-0 rounded-2xl border-2 border-dashed border-white/40">
      <motion.div style={{ "--rise": rise, "--flow": flow, "--fade": fade } as MotionStyle} className="h-[calc(100%+4px)] -m-0.5 [opacity:var(--fade)] [translate:0_var(--flow)] pinboard:[opacity:1] pinboard:[translate:0_var(--rise)]">
        {children}
      </motion.div>
    </div>
  );
}

// ─── How It Works animation switch (code only) ────────────────────────────────
// "slide": the road stays put and each step shifts up to replace the one before it.
// "drive": first-person road, one big sign at a time coming toward you.
const STEPS_ANIMATION = "slide" as "slide" | "drive";
// Testing switch beside the "How It Works" heading. Dev server only; set to true to show it on a deploy.
const SHOW_ANIMATION_TOGGLE = process.env.NODE_ENV !== "production";

// ─── Road sign ───────────────────────────────────────────────────────────────

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// Scroll progress (0..1) to "which sign we are at" (0..last), pausing on each sign.
function signAt(progress: number) {
  const x = progress * (howItWorks.length - 1);
  const k = Math.floor(x);
  return k + clamp01((x - k - 0.25) / 0.5);
}

// d > 0: step still ahead. d < 0: already passed. Only one step is ever visible.
function useStep(index: number, progress: MotionValue<number>) {
  const d = useTransform(progress, (p) => index - signAt(p));
  const opacity = useTransform(d, (v) => clamp01((0.5 - Math.abs(v)) / 0.2));
  return { d, opacity };
}

// "slide": a milestone on the road with its card, moving vertically into the same spot.
function RoadRow({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const s = howItWorks[index];
  const Icon = stepIcons[index];
  const { d, opacity } = useStep(index, progress);
  const y = useTransform(d, (v) => `${Math.max(-0.5, Math.min(0.5, v)) * 70}%`);

  return (
    <motion.li
      style={{ "--o": opacity, "--y": y } as MotionStyle}
      className="grid grid-cols-[88px_1fr] md:grid-cols-[220px_1fr] items-center gap-x-3 md:gap-x-10 pin:absolute pin:inset-0 pin:pb-[12dvh] pin:[opacity:var(--o)] pin:[translate:0_var(--y)]"
    >
      <div className={`${cond} justify-self-center w-[64px] md:w-[148px] overflow-hidden rounded-t-full rounded-b-xl border-4 md:border-[6px] border-[#181b1f] bg-white text-center font-extrabold`}>
        <div className="border-b-4 md:border-b-[6px] border-[#181b1f] bg-[#f5b800] pt-4 pb-2 md:pt-[clamp(1rem,3.5dvh,1.75rem)] text-2xl md:text-5xl leading-none">{s.step}</div>
        <div className="flex justify-center py-2.5 md:py-4"><Icon className="size-6 md:size-10" /></div>
      </div>
      <div className="rounded-2xl bg-white p-5 md:px-12 md:py-10">
        <h3 className={`${cond} text-[length:clamp(1.6rem,min(5dvh,7vw),2.5rem)] font-bold leading-none mb-2`}>{s.title}</h3>
        <p className="text-base md:text-xl text-[#525a62]">{s.desc}</p>
      </div>
    </motion.li>
  );
}

// "drive": small and high up the road while ahead, bigger and lower as it passes.
function RoadSign({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const s = howItWorks[index];
  const Icon = stepIcons[index];
  const { d, opacity } = useStep(index, progress);
  const scale = useTransform(d, (v) => v > 0 ? 1 - Math.min(v, 0.5) * 1.4 : 1 + Math.min(-v, 0.5));
  const y = useTransform(d, (v) => `${v > 0 ? -Math.min(v, 0.5) * 30 : Math.min(-v, 0.5) * 50}dvh`);

  return (
    <motion.li
      style={{ "--o": opacity, "--s": scale, "--y": y } as MotionStyle}
      className="flex flex-col items-center w-full max-w-[720px] justify-self-center pin:[grid-area:1/1] pin:[opacity:var(--o)] pin:[scale:var(--s)] pin:[translate:0_var(--y)]"
    >
      <div className="w-full overflow-hidden rounded-t-[56px] md:rounded-t-[88px] rounded-b-2xl border-4 md:border-[6px] border-[#181b1f] bg-white text-center shadow-[0_24px_50px_rgba(24,27,31,0.28)]">
        <div className={`${cond} border-b-4 md:border-b-[6px] border-[#181b1f] bg-[#f5b800] pt-[clamp(0.6rem,1.8dvh,1rem)] pb-1.5 text-[length:clamp(2.5rem,min(8dvh,14vw),4.5rem)] font-extrabold leading-none`}>{s.step}</div>
        <div className="px-5 md:px-10 py-[clamp(1rem,2.5dvh,1.75rem)]">
          <Icon className="mx-auto mb-2 size-[clamp(2rem,4dvh,2.5rem)]" />
          <h3 className={`${cond} text-[length:clamp(1.9rem,min(5.5dvh,8.5vw),3rem)] font-extrabold leading-none mb-2`}>{s.title}</h3>
          <p className="text-[length:clamp(1rem,min(2.4dvh,4.4vw),1.25rem)] text-[#525a62] text-balance">{s.desc}</p>
        </div>
      </div>
      <div className="flex w-full justify-between px-[18%]" aria-hidden="true">
        <span className="w-3 md:w-5 h-[clamp(1.5rem,5dvh,3rem)] bg-[#8b949b]" />
        <span className="w-3 md:w-5 h-[clamp(1.5rem,5dvh,3rem)] bg-[#8b949b]" />
      </div>
    </motion.li>
  );
}

// ─── Demo Modal ───────────────────────────────────────────────────────────────

function DemoModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ full_name: "", phone: "", school_name: "" });
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    setErrorMsg("");

    try {
      const supabase = createSupabaseBrowser();
      const { error } = await supabase.from("demo_requests").insert({
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
        school_name: form.school_name.trim(),
      });

      if (error) throw error;
      setStatus("success");
    } catch {
      setStatus("error");
      setErrorMsg("Something went wrong. Please try again or email us at connect@deboistech.in");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#181b1f]/70 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        role="dialog"
        aria-modal="true"
        aria-label="Book a Demo"
        className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className={`absolute top-4 right-4 p-2 rounded-lg transition-colors ${status === "success" ? "text-gray-500 hover:bg-black/5" : "text-white hover:bg-white/15"}`}
        >
          <X className="w-5 h-5" />
        </button>

        {status === "success" ? (
          <div className="text-center p-8 py-14">
            <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-[#0d5f40] flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-white" />
            </div>
            <h3 className={`${cond} text-3xl font-bold mb-3`}>We&apos;ll be in touch!</h3>
            <p className="text-[#525a62] leading-relaxed">
              Our team at{" "}
              <span className="text-[#0d5f40] font-semibold">connect@deboistech.in</span>{" "}
              will contact you within 24 hours.
            </p>
            <button onClick={onClose} className={`${btnGold} mt-8`}>
              Close
            </button>
          </div>
        ) : (
          <>
            <div className="bg-[#0d5f40] text-white px-8 py-7">
              <h3 className={`${cond} text-3xl font-bold mb-1 pr-8`}>Book a Demo</h3>
              <p className="text-white/80 text-sm">
                Fill in your details and we&apos;ll schedule a personalised walkthrough.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-8">
              <div>
                <label htmlFor="demo-name" className="block text-sm font-semibold mb-1.5">Your Name</label>
                <input
                  id="demo-name"
                  required
                  type="text"
                  placeholder="e.g. Rajesh Kumar"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className={field}
                />
              </div>
              <div>
                <label htmlFor="demo-phone" className="block text-sm font-semibold mb-1.5">Phone Number</label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    id="demo-phone"
                    required
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className={`${field} pl-10`}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="demo-school" className="block text-sm font-semibold mb-1.5">Driving School Name</label>
                <input
                  id="demo-school"
                  required
                  type="text"
                  placeholder="e.g. Rudra Driving School"
                  value={form.school_name}
                  onChange={(e) => setForm({ ...form, school_name: e.target.value })}
                  className={field}
                />
              </div>

              {status === "error" && (
                <p className="text-red-600 text-sm">{errorMsg}</p>
              )}

              <button
                type="submit"
                disabled={status === "loading"}
                className={`${btnGold} w-full disabled:opacity-60 disabled:cursor-not-allowed`}
              >
                {status === "loading" ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Submitting&hellip;</>
                ) : (
                  <>Request a Demo <ArrowRight className="w-4 h-4" /></>
                )}
              </button>
            </form>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function LandingPage() {
  const year = new Date().getFullYear();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoOpen, setDemoOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("");
  const [showTopBtn, setShowTopBtn] = useState(false);
  const sectionsRef = useRef<string[]>(["features", "pricing", "faq"]);

  // How It Works is pinned while scrolling: scroll position drives the road and which sign is in front.
  // The `pin:` classes (globals.css) fall back to a plain list for reduced motion and very short screens.
  const stepsRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: stepsRef, offset: ["start 76px", "end end"] });
  const reduceMotion = useReducedMotion();
  const [animation, setAnimation] = useState(STEPS_ANIMATION);
  // How It Works road: toward you in "drive", the same way the cards move in "slide"
  const driveRoad = useTransform(scrollYProgress, (p) => reduceMotion ? "0px" : `${p * 1600}px`);
  const slideRoad = useTransform(scrollYProgress, (p) => reduceMotion ? "0px" : `${-p * 1600}px`);
  // Sideways roads move slower than the page, for depth
  const { scrollY } = useScroll();
  const stripRoad = useTransform(scrollY, (v) => reduceMotion ? "0px" : `${-v * 0.35}px`);
  // The features card swings in on its right edge, lies flat to be read, then carries on to the back
  const featuresRef = useRef<HTMLElement>(null);
  const { scrollYProgress: turnProgress } = useScroll({ target: featuresRef, offset: ["start 85%", "start 20%"] });
  const { scrollYProgress: leaveProgress } = useScroll({ target: featuresRef, offset: ["end 65%", "end 15%"] });
  const flip = useTransform([turnProgress, leaveProgress], ([enter, leave]: number[]) => reduceMotion ? 0 : 90 * (1 - enter - leave));
  // the spring evens out wheel steps; a big leap is a link or back-to-top jump, so it snaps
  const smoothFlip = useSpring(flip, { stiffness: 170, damping: 28, mass: 0.6 });
  useMotionValueEvent(flip, "change", (v) => { if (Math.abs(v - (flip.getPrevious() ?? v)) > 70) smoothFlip.jump(v); });
  const pricingRef = useRef<HTMLElement>(null);
  const { scrollYProgress: pricingProgress } = useScroll({ target: pricingRef, offset: ["start 76px", "end end"] });

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
      setShowTopBtn(window.scrollY > 400);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Active section tracking via IntersectionObserver
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    sectionsRef.current.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    document.body.style.overflow = demoOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [demoOpen]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdFaq) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdOrg) }} />

      <MotionConfig reducedMotion="user">
      <div data-landing className={`${barlow.className} ${condensed.variable} min-h-screen bg-[#edf0f1] text-[#181b1f] selection:bg-[#f5b800] selection:text-[#181b1f]`}>

        <AnimatePresence>
          {demoOpen && <DemoModal onClose={() => setDemoOpen(false)} />}
        </AnimatePresence>

        {/* ─── Navbar ─── */}
        <nav className={`fixed inset-x-0 top-0 z-50 bg-white transition-shadow ${scrolled ? "shadow-[0_4px_20px_rgba(24,27,31,0.14)]" : ""}`}>
          <div className="max-w-[1248px] mx-auto h-[76px] px-4 sm:px-6 flex items-center justify-between">
            <div className="relative h-11 w-[150px] md:w-[170px]">
              <Image src="/logo_icon.png" alt="MotoAdmin" fill sizes="170px" className="object-contain object-left" priority />
            </div>

            <div className="hidden md:flex items-center gap-8">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className={`py-1 font-semibold border-b-4 transition-colors ${activeSection === link.id ? "border-[#f5b800]" : "border-transparent hover:border-[#f5b800]/50"}`}
                >
                  {link.label}
                </a>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-5">
              <Link href="/login" className="font-semibold hover:underline underline-offset-4">
                Log In
              </Link>
              <button onClick={() => setDemoOpen(true)} className={`${btnGold} !border-2 !px-5 !py-2`}>
                Book a Demo
              </button>
            </div>

            <button
              className="md:hidden p-2 rounded-lg hover:bg-gray-100"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                className="md:hidden overflow-hidden"
              >
                <div className="px-4 pb-5 pt-2 flex flex-col gap-1 border-t-2 border-[#edf0f1]">
                  {navLinks.map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="font-semibold py-2.5 px-3 rounded-lg hover:bg-[#edf0f1]"
                    >
                      {link.label}
                    </a>
                  ))}
                  <Link href="/login" className="font-semibold py-2.5 px-3">Log In</Link>
                  <button
                    onClick={() => { setMobileMenuOpen(false); setDemoOpen(true); }}
                    className={`${btnGold} mt-1`}
                  >
                    Book a Demo
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </nav>

        {/* ─── Hero: highway sign ─── */}
        <header className="pt-[104px] md:pt-[120px]">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="max-w-[1248px] mx-auto px-4 sm:px-6"
          >
            <div className={`${sign} grid lg:grid-cols-[1fr_300px] gap-8 items-center px-6 py-10 md:px-12 md:py-14`}>
              <div>
                <h1 className={`${cond} text-[2.6rem] leading-[1.02] sm:text-6xl lg:text-[3.15rem] xl:text-[4.4rem] font-extrabold text-balance`}>
                  The Smartest Way to Run
                  <span className="block text-[#f5b800]">Your Driving School</span>
                </h1>
                <p className="mt-6 mb-8 max-w-xl text-lg md:text-xl text-[#e0efe8]">
                  Manage customers, track documents, automate WhatsApp reminders, and grow revenue — all from one dashboard.
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button onClick={() => setDemoOpen(true)} className={`${btnGold} !border-[#f5b800]`}>
                    Book a Demo <ArrowRight className="w-4 h-4" />
                  </button>
                  <a href="#features" className={`${btn} border-white hover:bg-white/10`}>
                    See Features
                  </a>
                </div>
              </div>

              <ul className={`${cond} border-t-4 lg:border-t-0 lg:border-l-4 border-white lg:pl-8 divide-y-2 divide-white/30 text-2xl md:text-3xl font-bold`}>
                {["No setup fees", "WhatsApp alerts", "Easy Logging"].map((item) => (
                  <li key={item} className="flex items-center gap-3 py-5">
                    <CheckCircle2 className="w-7 h-7 shrink-0 text-[#f5b800]" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex justify-between px-[14%]" aria-hidden="true">
              <span className="w-4 h-12 bg-[#9aa2a8]" />
              <span className="w-4 h-12 bg-[#9aa2a8]" />
            </div>
          </motion.div>
          <RoadStrip x={stripRoad} />
        </header>

        {/* ─── How It Works: one step on screen at a time (see STEPS_ANIMATION) ─── */}
        {/* Section height minus one screen = scroll distance for the sequence: 65dvh per step change. */}
        <section ref={stepsRef} className="relative pin:h-[calc(295dvh-76px)]">
          <div className="py-14 md:py-24 pin:py-0 pin:sticky pin:top-[76px] pin:h-[calc(100dvh-76px)] pin:flex pin:flex-col pin:overflow-hidden">
            <div className="relative z-10 px-4 text-center pin:pt-3 md:pin:pt-4">
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                <h2 className={`${cond} text-4xl md:text-6xl font-extrabold leading-none`}>How It Works</h2>
                {SHOW_ANIMATION_TOGGLE && (
                  <div role="group" aria-label="Animation style (testing)" className="flex overflow-hidden rounded-lg border-2 border-[#181b1f] text-sm font-bold capitalize">
                    {(["slide", "drive"] as const).map((v) => (
                      <button key={v} type="button" aria-pressed={animation === v} onClick={() => setAnimation(v)} className={`px-3 py-1 capitalize ${animation === v ? "bg-[#f5b800]" : "bg-white"}`}>
                        {v}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <p className="mt-1 text-base md:text-lg text-[#525a62]">Four steps. No IT team needed.</p>
            </div>

            {animation === "drive" ? (
              <div className="relative mt-6 pin:mt-2 pin:flex-1 pin:min-h-0">
                {/* Ground, rails and road in perspective, all moving toward you */}
                <div className="hidden pin:block absolute inset-x-0 bottom-0 h-[78%] overflow-hidden border-t-4 border-[#c9d0d4] [perspective:420px] [perspective-origin:50%_0]" aria-hidden="true">
                  <motion.div style={{ backgroundPositionY: driveRoad }} className="roadside absolute bottom-0 left-1/2 -translate-x-1/2 flex h-[1400px] w-[250vw] justify-center origin-bottom [transform:rotateX(72deg)]">
                    <motion.div style={{ backgroundPositionY: driveRoad }} className="rail-y w-6" />
                    <motion.div style={{ backgroundPositionY: driveRoad }} className="lane-y w-[115vw] md:w-[76vw]" />
                    <motion.div style={{ backgroundPositionY: driveRoad }} className="rail-y w-6" />
                  </motion.div>
                </div>

                <ol className="relative grid md:grid-cols-2 gap-5 px-4 pin:h-full pin:grid-cols-1 pin:content-start pin:pt-[2dvh]">
                  {howItWorks.map((s, i) => (
                    <RoadSign key={s.step} index={i} progress={scrollYProgress} />
                  ))}
                </ol>
              </div>
            ) : (
              <div className="relative mt-6 pin:mt-3 pin:flex-1 pin:min-h-0">
                {/* Rough ground on both sides of the road, scrolling with it */}
                <motion.div style={{ backgroundPositionY: slideRoad }} className="roadside absolute inset-0" aria-hidden="true" />
                <div className="relative mx-auto max-w-[1248px] px-4 sm:px-6 pin:h-full">
                  <div className="relative pin:h-full pin:overflow-hidden">
                    <div className="absolute inset-y-0 left-[4px] w-[80px] md:left-[24px] md:w-[172px] flex" aria-hidden="true">
                      <motion.div style={{ backgroundPositionY: slideRoad }} className="rail-y w-2 md:w-3" />
                      <motion.div style={{ backgroundPositionY: slideRoad }} className="lane-y flex-1" />
                      <motion.div style={{ backgroundPositionY: slideRoad }} className="rail-y w-2 md:w-3" />
                    </div>
                    <ol className="relative grid gap-4 pin:block pin:h-full">
                      {howItWorks.map((s, i) => (
                        <RoadRow key={s.step} index={i} progress={scrollYProgress} />
                      ))}
                    </ol>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ─── Documents: road signs ─── */}
        <section className="pb-14 md:pb-24">
          <div className="max-w-[1248px] mx-auto px-4 sm:px-6">
            <h2 className={h2}>Documents we track</h2>
            <ul className="mt-10 grid grid-cols-4 lg:grid-cols-7 gap-3 md:gap-4 text-center">
              {documents.map((doc, i) => (
                <li key={doc}>
                  <div aria-hidden="true" className={`${cond} grid aspect-square place-items-center rounded-2xl border-4 border-[#181b1f] bg-[#f5b800] p-1 text-2xl md:text-5xl font-extrabold`}>
                    <span className="grid h-full w-full place-items-center rounded-[9px] border-[3px] border-[#181b1f]">{documentCodes[i]}</span>
                  </div>
                  <p className="mt-3 text-xs sm:text-sm md:text-base font-semibold leading-tight">{doc}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ─── Features: departure board ─── */}
        <section ref={featuresRef} id="features" className="scroll-mt-24 pb-14 md:pb-24 overflow-x-clip">
          <div className="max-w-[1248px] mx-auto px-4 sm:px-6">
            <h2 className={h2}>Everything You Need</h2>
            <p className="mt-3 text-lg md:text-xl text-[#525a62]">Built exclusively for driving school operators.</p>

            <motion.div style={{ rotateY: smoothFlip, originX: 1, originY: 0, transformPerspective: 3000, transformStyle: "preserve-3d" }} className="relative mt-10">
            <span className="absolute inset-y-2.5 left-0 w-8 origin-left [transform:rotateY(90deg)] bg-linear-to-r from-[#737b83] to-[#1d2024]" aria-hidden="true" />
            <span className="absolute inset-y-2.5 right-0 w-8 origin-right [transform:rotateY(-90deg)] bg-linear-to-l from-[#737b83] to-[#1d2024]" aria-hidden="true" />
            <ul className="relative rounded-2xl bg-[#2a2d32] ring-1 ring-inset ring-white/15 shadow-[0_12px_0_#15171a,0_30px_44px_-8px_rgba(24,27,31,0.4)] px-5 md:px-10 py-2 text-white divide-y divide-white/15">
              {features.map((f, i) => (
                <motion.li
                  key={f.title}
                  initial={{ opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: i * 0.05 }}
                  className="grid grid-cols-[44px_1fr] md:grid-cols-[56px_340px_1fr] items-center gap-x-4 gap-y-1 py-6"
                >
                  <span className="row-span-2 md:row-span-1 self-start md:self-center flex h-11 w-11 items-center justify-center rounded-lg bg-[#f5b800] text-[#181b1f]">{f.icon}</span>
                  <h3 className={`${cond} text-2xl md:text-3xl font-bold text-[#f5b800]`}>{f.title}</h3>
                  <p className="text-[#cfd4d9] md:text-lg">{f.desc}</p>
                </motion.li>
              ))}
            </ul>
            </motion.div>
          </div>
        </section>

        {/* ─── Pricing: one board, three places that fill one scroll at a time ─── */}
        {/* The negative scroll margin makes the Pricing link land at the end of the sequence, all cards up. */}
        <section ref={pricingRef} id="pricing" className="scroll-mt-24 pb-14 md:pb-24 pinboard:pb-0 pinboard:h-[calc(280dvh-76px)] pinboard:scroll-mt-[calc(76px-180dvh)]">
          <div className="pinboard:sticky pinboard:top-[76px] pinboard:h-[calc(100dvh-76px)] pinboard:overflow-hidden">
            <div className="max-w-[1248px] mx-auto px-4 sm:px-6">
              <h2 className={`${h2} pinboard:pt-3 pinboard:text-5xl`}>Simple Pricing</h2>
              <p className="mt-3 pinboard:mt-1 text-lg md:text-xl pinboard:text-base text-[#525a62]">Two ways to pay. No hidden fees, no feature paywalls.</p>

              {/* Desktop keeps the board's earlier size; stacked on narrow screens it grows with the cards */}
              <div className={`${sign} mt-12 pinboard:mt-4 lg:h-[727px] xl:h-[535px] grid lg:grid-cols-3 gap-4 lg:gap-5 p-4 lg:p-6`}>
                {plans.map((plan, i) => {
                  const cta = `${btn} mt-auto !py-2 hover:-translate-y-0.5 ${plan.button}`;
                  return (
                    <PlanSlot key={plan.name} index={i} progress={pricingProgress}>
                      <div className={`flex h-full flex-col rounded-2xl p-5 ${plan.card}`}>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className={`${cond} text-2xl xl:text-3xl font-bold leading-none`}>{plan.name}</h3>
                          {plan.badge && <span className="shrink-0 rounded-full bg-[#181b1f] px-2 py-1 text-xs font-bold uppercase text-[#f5b800]">{plan.badge}</span>}
                        </div>
                        <p className="mt-1 opacity-80">{plan.tagline}</p>
                        <p className={`${cond} mt-4 text-5xl font-extrabold leading-none ${plan.accent}`}>
                          {plan.price}
                          {plan.per && <span className="text-2xl">{plan.per}</span>}
                        </p>
                        <ul className="mt-5 mb-4 space-y-2">
                          {plan.items.map((item) => (
                            <li key={item} className="flex items-center gap-2.5">
                              <CheckCircle2 className={`w-4 h-4 shrink-0 ${plan.accent}`} />
                              {item}
                            </li>
                          ))}
                        </ul>
                        {plan.href ? (
                          <a href={plan.href} className={cta}>Contact Sales</a>
                        ) : (
                          <button onClick={() => setDemoOpen(true)} className={cta}>Book a Demo</button>
                        )}
                      </div>
                    </PlanSlot>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ─── FAQ ─── */}
        <section id="faq" className="scroll-mt-24 pb-14 md:pb-24">
          <div className="max-w-[1248px] mx-auto px-4 sm:px-6">
            <h2 className={h2}>FAQ</h2>

            <div className="mt-10 grid md:grid-cols-2 items-start gap-4">
              {[0, 1].map((col) => (
                <div key={col} className="grid gap-4">
                  {faqs.map((faq, i) => Math.floor(i / Math.ceil(faqs.length / 2)) === col && (
                    <div key={faq.q} className={`rounded-2xl bg-white border-l-8 transition-colors ${openFaq === i ? "border-[#f5b800]" : "border-white"}`}>
                      <button
                        className={`${cond} w-full px-6 py-5 text-left flex items-center justify-between gap-4 text-xl md:text-2xl font-bold`}
                        onClick={() => setOpenFaq(openFaq === i ? null : i)}
                        aria-expanded={openFaq === i}
                      >
                        <span>{faq.q}</span>
                        <ChevronDown className={`w-5 h-5 shrink-0 transition-transform duration-300 ${openFaq === i ? "rotate-180" : ""}`} />
                      </button>
                      <div className={`px-6 text-[#525a62] leading-relaxed overflow-hidden transition-all duration-300 ${openFaq === i ? "max-h-72 pb-6 opacity-100" : "max-h-0 opacity-0"}`}>
                        {faq.a}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── Final CTA: end of the road ─── */}
        <RoadStrip x={stripRoad} />
        <section className="bg-[#2a2d32] text-white text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="max-w-3xl mx-auto px-6 pt-14 pb-20"
          >
            <h2 className={`${cond} text-5xl md:text-7xl font-extrabold leading-none text-balance`}>
              Ready to grow your <span className="text-[#f5b800]">driving school?</span>
            </h2>
            <p className="mt-5 mb-9 text-lg md:text-xl text-[#c4cad1]">
              Stop managing customers on paper. Let MotoAdmin handle records, reminders, and revenue.
            </p>
            <button onClick={() => setDemoOpen(true)} className={`${btnGold} !border-[#f5b800]`}>
              Book a Demo <ArrowRight className="w-5 h-5" />
            </button>
            <p className="mt-4 text-sm text-[#9aa2a8]">&#8377;12,000/year or &#8377;1,620/month &middot; No setup fees &middot; Enterprise plans available</p>
          </motion.div>
        </section>

        {/* ─── Footer ─── */}
        <footer className="bg-white pt-12 pb-6">
          <div className="max-w-[1248px] mx-auto px-4 sm:px-6">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6 mb-8">
              <div className="relative h-10 w-[150px]">
                <Image src="/logo_icon.png" alt="MotoAdmin" fill sizes="150px" className="object-contain object-left" />
              </div>
              <div className="flex gap-7 font-semibold">
                {navLinks.map((link) => (
                  <a key={link.href} href={link.href} className="hover:underline underline-offset-4">{link.label}</a>
                ))}
                <Link href="/login" className="hover:underline underline-offset-4">Log In</Link>
              </div>
            </div>

            <div className="flex flex-col md:flex-row justify-between items-center gap-3 text-sm text-[#525a62] border-t-2 border-[#edf0f1] pt-6">
              <p>&#169; {year} MotoAdmin. All rights reserved.</p>
              <p>
                A product by{" "}
                <a href="https://deboistech.in" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                  deboistech.in
                </a>
              </p>
            </div>
          </div>
        </footer>

        {/* Scroll to top */}
        <AnimatePresence>
          {showTopBtn && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.2 }}
              onClick={() => window.scrollTo({ top: 0, behavior: "instant" })}
              className="fixed bottom-6 right-6 z-40 flex h-11 w-11 items-center justify-center rounded-lg border-[3px] border-[#181b1f] bg-[#f5b800]"
              aria-label="Scroll to top"
            >
              <ChevronUp className="w-5 h-5" />
            </motion.button>
          )}
        </AnimatePresence>

      </div>
      </MotionConfig>
    </>
  );
}
