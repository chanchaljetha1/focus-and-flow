"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getTimeOfDayImage } from "@/lib/atmosphere";
import { getOpeningMessage, getButtonLabel } from "@/lib/messages";

const IMMEDIATE_MESSAGE = "Take a breath. You only need to begin.";

export default function OpeningScreen() {
  const router = useRouter();
  const [message, setMessage] = useState(IMMEDIATE_MESSAGE);
  const [openingImage, setOpeningImage] = useState("/images/Night.png");
  const [showButton, setShowButton] = useState(false);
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
    const imageFrame = requestAnimationFrame(() => {
      setOpeningImage(getTimeOfDayImage());
    });
    const buttonTimer = window.setTimeout(() => setShowButton(true), 300);

    getOpeningMessage().then((nextMessage) => {
      if (!cancelled) setMessage(nextMessage);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(imageFrame);
      clearTimeout(buttonTimer);
    };
  }, [router]);

  return (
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
      </div>
      <div className="ff-cinematic-shade" aria-hidden="true" />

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
    </main>
  );
}
