"use client";
import { useCallback, useState } from "react";
import OnboardingLayout from "@/components/onboarding/OnboardingLayout";
import ProgressStepper from "@/components/onboarding/ProgressStepper";
import WelcomeStep from "@/components/onboarding/WelcomeStep";
import LanguageStep from "@/components/onboarding/LanguageStep";
import CompanyStep from "@/components/onboarding/CompanyStep";
import SkillStep from "@/components/onboarding/SkillStep";
import GoalStep from "@/components/onboarding/GoalStep";
import RoadmapStep from "@/components/onboarding/RoadmapStep";
import RoadmapPreview from "@/components/onboarding/RoadmapPreview";

import { useOnboarding } from "@/hooks/use-onboarding";
import { useAuthStore } from "@/store/authStore";

import { OnboardingRoadmapResult, saveOnboarding } from "@/services/onboarding.service";

export default function OnboardingPage() {
  const {
    step,
    data,
    nextStep,
    previousStep,
    goToStep,
    updateData,
  } = useOnboarding();
  const updateUserPartial = useAuthStore((state) => state.updateUserPartial);
  const [roadmapResult, setRoadmapResult] = useState<OnboardingRoadmapResult | null>(null);

  const generateRoadmap = useCallback(async () => {
    const result = await saveOnboarding(data);
    updateUserPartial({ onboarding_completed: true });
    return result;
  }, [data, updateUserPartial]);

  const finishRoadmapStep = useCallback((result: OnboardingRoadmapResult | null) => {
    updateUserPartial({ onboarding_completed: true });
    setRoadmapResult(result);
    nextStep();
  }, [nextStep, updateUserPartial]);

  const retryRoadmap = useCallback(async () => {
    const result = await generateRoadmap();
    setRoadmapResult(result);
    return result;
  }, [generateRoadmap]);

  return (
    <OnboardingLayout
      step={step}
      totalSteps={6}
      onJumpToStep={(targetStep) => {
        if (targetStep <= step) {
          goToStep(targetStep);
        }
      }}
      summary={{
        languagesCount: data.languages.length,
        companiesCount: data.companies.length,
        level: data.level,
        target: data.target,
        goalsCount: data.goals.length,
        dailyHours: data.dailyHours,
      }}
    >
      <div className="mb-6 lg:hidden">
        <ProgressStepper
          step={step}
          total={7}
        />
      </div>

      {/* STEP 1: Welcome */}
      {step === 0 && (
        <WelcomeStep
          onNext={nextStep}
        />
      )}

      {/* STEP 2: Programming Languages */}
      {step === 1 && (
        <LanguageStep
          selected={data.languages}
          onChange={(languages) =>
            updateData({
              languages,
            })
          }
          onNext={nextStep}
        />
      )}

      {/* STEP 3: Company Preferences */}
      {step === 2 && (
        <>
          <button
            onClick={previousStep}
            className="mb-6 inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
          >
            ← Back
          </button>

          <CompanyStep
            selected={data.companies}
            onChange={(companies) =>
              updateData({
                companies,
              })
            }
            onNext={nextStep}
          />
        </>
      )}

      {/* STEP 4: Skill Assessment */}
      {step === 3 && (
        <SkillStep
          level={data.level}
          confidence={data.confidence}
          target={data.target}
          graduationYear={data.graduationYear}
          onChange={(values) =>
            updateData(values)
          }
          onBack={previousStep}
          onNext={nextStep}
        />
      )}

      {/* STEP 5: Learning Goals & Pace */}
      {step === 4 && (
        <GoalStep
          selected={data.goals}
          dailyHours={data.dailyHours}
          onChange={(goals, dailyHours) =>
            updateData({
              goals,
              dailyHours,
            })
          }
          onBack={previousStep}
          onNext={nextStep}
        />
      )}

      {/* STEP 6: AI Roadmap Generation */}
      {step === 5 && (
        <RoadmapStep
          onGenerate={generateRoadmap}
          onComplete={finishRoadmapStep}
        />
      )}

      {/* STEP 7: Blueprint Preview & Launch */}
      {step === 6 && (
        <RoadmapPreview
          roadmap={roadmapResult?.roadmap ?? null}
          generationStatus={roadmapResult?.generation_status ?? "pending"}
          message={roadmapResult?.message}
          onRetry={retryRoadmap}
        />
      )}
    </OnboardingLayout>
  );
}