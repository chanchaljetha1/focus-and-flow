"use client";

<<<<<<< HEAD
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getTimeOfDayImage } from "@/lib/atmosphere";
=======
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
import { getOpeningMessage, getButtonLabel } from "@/lib/messages";

const IMMEDIATE_MESSAGE = "Take a breath. You only need to begin.";

export default function OpeningScreen() {
  const router = useRouter();
  const [message, setMessage] = useState(IMMEDIATE_MESSAGE);
<<<<<<< HEAD
  const [openingImage, setOpeningImage] = useState("/images/Night.png");
  const [showButton, setShowButton] = useState(false);
=======
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
  const buttonLabel = getButtonLabel();

  useEffect(() => {
    try {
      if (!localStorage.getItem("ff_onboarded")) {
        router.replace(
          localStorage.getItem("ff_welcomed") ? "/onboarding" : "/welcome"
        );
        return;
      }
    } catch {
      router.replace("/welcome");
      return;
    }

    let cancelled = false;
<<<<<<< HEAD
    const imageFrame = requestAnimationFrame(() => {
      setOpeningImage(getTimeOfDayImage());
    });
    const buttonTimer = window.setTimeout(() => setShowButton(true), 300);
=======
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5

    getOpeningMessage().then((nextMessage) => {
      if (!cancelled) setMessage(nextMessage);
    });

    return () => {
      cancelled = true;
<<<<<<< HEAD
      cancelAnimationFrame(imageFrame);
      clearTimeout(buttonTimer);
=======
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
    };
  }, [router]);

  return (
<<<<<<< HEAD
    <main className="ff-cinematic-screen ff-screen-enter">
      <div className="ff-cinematic-media" aria-hidden="true">
        <Image
          className="ff-cinematic-image"
          src={openingImage}
          alt=""
          fill
          priority
          sizes="100vw"
        />
=======
    <main
      className="ff-screen-enter"
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--ff-padding-screen)",
        background: [
          "radial-gradient(ellipse at 30% 20%, var(--ff-atmosphere-mist), transparent 55%)",
          "radial-gradient(ellipse at 72% 78%, var(--ff-atmosphere-ocean), transparent 50%)",
          "var(--ff-bg)",
        ].join(", "),
      }}
    >
      <div
        style={{
          maxWidth: "340px",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "var(--ff-space-8)",
        }}
      >
        <div className="ff-opening-breath" aria-hidden="true">
          <span />
        </div>

        <p
          aria-live="polite"
          style={{
            fontFamily: "var(--ff-font-display)",
            fontSize: "28px",
            fontWeight: 300,
            letterSpacing: "-0.02em",
            lineHeight: 1.45,
            color: "var(--ff-ink)",
            textAlign: "center",
            margin: 0,
            minHeight: "4.1em",
            textWrap: "balance",
          }}
        >
          {message}
        </p>

        <Link
          className="ff-primary-action ff-opening-action"
          href="/today"
          style={{
            maxWidth: "280px",
            width: "100%",
            minHeight: "48px",
            padding: "13px 0",
            background: "var(--ff-ocean-600)",
            color: "var(--ff-white)",
            border: "none",
            borderRadius: "var(--ff-radius-pill)",
            fontFamily: "var(--ff-font-body)",
            fontSize: "14px",
            fontWeight: 500,
            letterSpacing: "0.01em",
            cursor: "pointer",
            textDecoration: "none",
            display: "grid",
            placeItems: "center",
          }}
        >
          {buttonLabel}
        </Link>
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
      </div>
      <div className="ff-cinematic-shade" aria-hidden="true" />

<<<<<<< HEAD
      <div className="ff-cinematic-content">
        <div className="ff-editorial-rail" aria-hidden="true">
          <span>A quiet place to begin</span>
          <span>One session at a time</span>
        </div>

        <section className="ff-opening-copy">
          <p className="ff-opening-kicker">Start where you are</p>
          <p className="ff-opening-message" aria-live="polite">
            {message}
          </p>

          <Link
            className="ff-editorial-cta"
            data-visible={showButton}
            href="/today"
          >
            <span>{buttonLabel}</span>
          </Link>
        </section>
      </div>
=======
      <style>{`
        .ff-opening-breath {
          position: relative;
          width: 72px;
          height: 72px;
          display: grid;
          place-items: center;
        }
        .ff-opening-breath::before,
        .ff-opening-breath::after,
        .ff-opening-breath span {
          content: "";
          position: absolute;
          border-radius: 50%;
        }
        .ff-opening-breath::before {
          inset: 0;
          border: 1px solid var(--ff-ocean-200);
          animation: ffOpeningRipple 3.8s ease-in-out infinite;
        }
        .ff-opening-breath::after {
          inset: 12px;
          background: var(--ff-ocean-100);
          animation: ffOpeningRipple 3.8s ease-in-out 380ms infinite;
        }
        .ff-opening-breath span {
          width: 14px;
          height: 14px;
          background: var(--ff-ocean-400);
          box-shadow: 0 0 0 8px color-mix(in srgb, var(--ff-ocean-400) 12%, transparent);
        }
        .ff-opening-action {
          animation: ffOpeningAction var(--ff-ease-fade) 300ms both;
        }
        @keyframes ffOpeningRipple {
          0%, 100% { transform: scale(0.88); opacity: 0.5; }
          50% { transform: scale(1.08); opacity: 1; }
        }
        @keyframes ffOpeningAction {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
    </main>
  );
}
