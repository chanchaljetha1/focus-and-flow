"use client";

import { useRouter } from "next/navigation";

export default function WelcomePage() {
  const router = useRouter();

  function handleStart() {
    localStorage.setItem("ff_welcomed", "1");
    router.push("/onboarding");
  }

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--ff-padding-screen)",
        background: [
          "radial-gradient(ellipse at 30% 20%, rgba(108, 184, 166, 0.13), transparent 55%)",
          "radial-gradient(ellipse at 72% 78%, rgba(91, 170, 180, 0.09), transparent 50%)",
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
          gap: "var(--ff-space-12)",
        }}
      >
        <h1
          style={{
            fontFamily: "var(--ff-font-display)",
            fontSize: "48px",
            fontWeight: 300,
            letterSpacing: "-0.03em",
            lineHeight: 1.15,
            color: "var(--ff-ink)",
            margin: 0,
            textAlign: "center",
          }}
        >
          Focus & Flow
        </h1>

        <button
          onClick={handleStart}
          style={{
            width: "100%",
            maxWidth: "280px",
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
          }}
        >
          Let&apos;s begin.
        </button>
      </div>
    </main>
  );
}
