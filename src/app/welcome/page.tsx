"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getTimeOfDayImage } from "@/lib/atmosphere";

export default function WelcomePage() {
  const router = useRouter();
  const [welcomeImage, setWelcomeImage] = useState("/images/Morning.png");

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setWelcomeImage(getTimeOfDayImage());
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  function handleStart() {
    try {
      localStorage.setItem("ff_welcomed", "1");
    } catch {
      // Onboarding remains usable even when browser storage is unavailable.
    }
    router.push("/onboarding");
  }

  return (
<<<<<<< HEAD
    <main className="ff-cinematic-screen ff-screen-enter">
      <div className="ff-cinematic-media" aria-hidden="true">
        <Image
          className="ff-cinematic-image"
          src={welcomeImage}
          alt=""
          fill
          priority
          sizes="100vw"
        />
      </div>
      <div className="ff-cinematic-shade" aria-hidden="true" />

      <div className="ff-cinematic-content">
        <div className="ff-editorial-rail" aria-hidden="true">
          <span>Focus / Flow</span>
          <span>A calm daily ritual</span>
        </div>

        <h1 className="ff-welcome-title">
          A quieter way
          <br />
          <i>to focus.</i>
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
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
        </h1>
        <p className="ff-welcome-subtitle">
          Three things that matter. One protected session. A day that can end
          gently.
        </p>

        <button
<<<<<<< HEAD
          className="ff-editorial-cta"
          data-visible="true"
=======
          className="ff-primary-action"
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
          onClick={handleStart}
        >
<<<<<<< HEAD
          <span>Let&apos;s begin.</span>
=======
          Let&apos;s begin.
>>>>>>> 0a3d8ed0d6126a35763bc9a5739af51ec48146e5
        </button>
      </div>
    </main>
  );
}
