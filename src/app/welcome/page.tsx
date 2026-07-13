"use client";

import { useRouter } from "next/navigation";

export default function WelcomePage() {
  const router = useRouter();

  function handleStart() {
    try {
      localStorage.setItem("ff_welcomed", "1");
    } catch {
      // Onboarding remains usable even when browser storage is unavailable.
    }
    router.push("/onboarding");
  }

  return (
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
          className="ff-primary-action"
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
