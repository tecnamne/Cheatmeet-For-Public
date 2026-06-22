"use client";

import { useEffect } from "react";
import {
  HeaderMUI as Header,
  HeroNewMUI as Hero,
  HowItWorksMUI as HowItWorks,
  LiveAssistantMUI as LiveAssistant,
  PreparationMUI as Preparation,
  AnalysisMUI as Analysis,
  FinalCTAMUI as FinalCTA,
  FooterMUI as Footer,
} from "@/components/home";
import { trackEvent } from "@/lib/analytics";

export default function Home() {
  // Отслеживание просмотра главной страницы
  useEffect(() => {
    trackEvent("mrk_page_viewed", {
      page_path: "/",
      page_title: "Главная",
    });
  }, []);

  useEffect(() => {
    const scrollToHash = () => {
      const hash = window.location.hash;
      if (!hash) {
        return;
      }

      const sectionId = hash.replace("#", "");
      const element = document.getElementById(sectionId);
      if (!element) {
        return;
      }

      const headerOffset = 80;
      const elementPosition = element.getBoundingClientRect().top;
      const offsetPosition =
        elementPosition + window.pageYOffset - headerOffset;

      window.scrollTo({
        top: offsetPosition,
        behavior: "smooth",
      });
    };

    scrollToHash();
    window.addEventListener("hashchange", scrollToHash);

    return () => {
      window.removeEventListener("hashchange", scrollToHash);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[var(--color-brand-bg)]">
      <Header />
      <Hero />
      <HowItWorks />
      <LiveAssistant />
      <Preparation />
      <Analysis />
      <FinalCTA />
      <Footer />
    </div>
  );
}
