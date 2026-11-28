"use client";

import { useCallback, useEffect, useState } from "react";
import { OnboardingData } from "@/types/onboarding";

const STORAGE_KEY = "qubira_onboarding_draft";
const STEP_KEY = "qubira_onboarding_step";

const initialData: OnboardingData = {
  languages: [],
  companies: [],
  level: "Intermediate",
  confidence: 65,
  target: "10-20 LPA",
  graduationYear: "2027",
  goals: ["Data Structures & Algorithms"],
  dailyHours: 2,
  weeklyDays: 5,
  studyPace: "Steady",
};

export function useOnboarding() {
  const [step, setStep] = useState(0);
  const [data, setData] = useState<OnboardingData>(initialData);
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydrate from localStorage on client mount
  useEffect(() => {
    try {
      const savedData = localStorage.getItem(STORAGE_KEY);
      if (savedData) {
        const parsed = JSON.parse(savedData);
        if (parsed && typeof parsed === "object") {
          setData((prev) => ({ ...prev, ...parsed }));
        }
      }
      const savedStep = localStorage.getItem(STEP_KEY);
      if (savedStep !== null) {
        const stepNum = parseInt(savedStep, 10);
        if (!isNaN(stepNum) && stepNum >= 0 && stepNum <= 6) {
          setStep(stepNum);
        }
      }
    } catch {
      // localStorage unavailable or restricted
    } finally {
      setIsHydrated(true);
    }
  }, []);

  // Sync to localStorage
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      localStorage.setItem(STEP_KEY, String(step));
    } catch {
      // Ignore storage errors
    }
  }, [data, step, isHydrated]);

  const nextStep = useCallback(() => {
    setStep((prev) => Math.min(prev + 1, 6));
  }, []);

  const previousStep = useCallback(() => {
    setStep((prev) => Math.max(prev - 1, 0));
  }, []);

  const goToStep = useCallback((targetStep: number) => {
    if (targetStep >= 0 && targetStep <= 6) {
      setStep(targetStep);
    }
  }, []);

  const updateData = useCallback((values: Partial<OnboardingData>) => {
    setData((prev) => ({
      ...prev,
      ...values,
    }));
  }, []);

  const clearOnboardingDraft = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STEP_KEY);
    } catch {
      // Ignore
    }
  }, []);

  return {
    step,
    data,
    isHydrated,
    nextStep,
    previousStep,
    goToStep,
    updateData,
    clearOnboardingDraft,
  };
}
