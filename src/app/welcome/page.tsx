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
        </h1>
        <p className="ff-welcome-subtitle">
          Three things that matter. One protected session. A day that can end
          gently.
        </p>

        <button
          className="ff-editorial-cta"
          data-visible="true"
          onClick={handleStart}
        >
          <span>Let&apos;s begin.</span>
        </button>
      </div>
    </main>
  );
}
