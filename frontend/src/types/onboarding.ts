export interface OnboardingData {
  // Step 1: Languages
  languages: string[];

  // Step 2: Companies
  companies: string[];

  // Step 3: Skill & Academic
  level: string;
  confidence: number;
  target: string;
  graduationYear: string;

  // Step 4: Goals
  goals: string[];

  // Step 5: Study Schedule
  dailyHours: number;
  weeklyDays?: number;
  studyPace?: "Steady" | "Accelerated" | "Bootcamp";
}
