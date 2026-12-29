"use server";
import type { ReviewItem } from "@/components/assessment/AnswerReview";

// Each pair tests the same skill. Alternate forms keep consecutive papers disjoint.
const bank = [
  [
    "Quantitative",
    "A service handles 240 requests per minute. Throughput rises 25%, then falls 20%. What is the final rate?",
    "240|228|252|264",
    "240 × 1.25 × 0.8 = 240. Each percentage uses the latest rate.",
  ],
  [
    "Quantitative",
    "A ₹1,500 course is discounted 20%. An additional 5% discount applies to the reduced price. What is paid?",
    "₹1,140|₹1,125|₹1,175|₹1,200",
    "The first discount leaves ₹1,200. Subtract another ₹60.",
  ],
  [
    "Quantitative",
    "Two machines finish a batch in 6 and 12 hours respectively. Working together at constant rates, how long do they take?",
    "4 hours|3 hours|9 hours|5 hours",
    "Add rates, 1/6 + 1/12 = 1/4 batch per hour.",
  ],
  [
    "Quantitative",
    "Eight analysts review 480 records in 3 hours. At the same individual rate, how many records can five review in 4 hours?",
    "400|300|450|600",
    "Each analyst reviews 480 ÷ 24 = 20 per hour. Multiply by 20 analyst-hours.",
  ],
  [
    "Quantitative",
    "A class of 20 averages 68 and another class of 30 averages 78. Find the combined mean.",
    "74|73|75|72",
    "Weight the means by class size. (1360 + 2340) / 50 = 74.",
  ],
  [
    "Quantitative",
    "Of 80 students, 46 practise SQL, 38 practise Java and 14 practise both. How many practise neither?",
    "10|4|14|24",
    "46 + 38 − 14 = 70 distinct students. Subtract from 80.",
  ],
  [
    "Reasoning",
    "Every reviewer is trained. No trainee is trained. Which conclusion must follow?",
    "No reviewer is a trainee|All trained staff review|Some trainees review|All staff are trained",
    "Reviewers belong to the trained set, which excludes every trainee.",
  ],
  [
    "Reasoning",
    "A deployment requires a passing build. A passing build requires tests. Which condition alone rules out deployment?",
    "Tests never ran|Tests passed|Build passed|A reviewer is available",
    "Deployment implies a passing build and therefore tests. Missing tests breaks the necessary chain.",
  ],
  [
    "Reasoning",
    "P, Q, R and S present once each. P precedes Q. R immediately follows Q. S is first. Who is third?",
    "Q|P|R|S",
    "The only valid sequence is S, P, Q, R.",
  ],
  [
    "Reasoning",
    "Tasks A and B take 4 and 6 minutes in parallel. C takes 3 minutes after both finish. What is the earliest completion?",
    "9 minutes|13 minutes|7 minutes|6 minutes",
    "C waits for the slower task. max(4,6) + 3 = 9.",
  ],
  [
    "Reasoning",
    "A counter reads 3, 7, 15, 31. Each update doubles the previous reading and adds one. Find the next value.",
    "63|62|64|65",
    "Double 31 to get 62, then add one.",
  ],
  [
    "Reasoning",
    "Exactly one of X and Y is selected. Selecting Z requires X. If Y is selected, which is true?",
    "Z is excluded|Z is selected|X is selected|Z is unrestricted",
    "Y excludes X, and Z cannot be selected without X.",
  ],
  [
    "Technical",
    "An indexed column has values 4, NULL, 4 and 7. What does COUNT(DISTINCT column_name) return?",
    "2|3|4|1",
    "COUNT ignores NULL. DISTINCT keeps just 4 and 7.",
  ],
  [
    "Technical",
    "Which SQL clause filters groups by their aggregate after GROUP BY?",
    "HAVING|WHERE|ORDER BY|DISTINCT",
    "HAVING applies conditions to groups. WHERE filters rows before grouping.",
  ],
  [
    "Technical",
    "Which structure best serves tickets strictly in order of arrival?",
    "FIFO queue|Stack|Max heap by urgency|Unordered set",
    "A queue removes the oldest inserted ticket first.",
  ],
  [
    "Technical",
    "Which structure stores unmatched opening brackets during a left-to-right nesting check?",
    "Stack|FIFO queue|Sorted set|Counter alone",
    "The newest unmatched opener must match the next closing bracket. A stack provides this order.",
  ],
  [
    "Technical",
    "For n = 32, how often does the loop body run? for (i = 1; i < n; i *= 2)",
    "5|4|6|32",
    "The body sees 1, 2, 4, 8 and 16. At 32 the condition fails.",
  ],
  [
    "Technical",
    "For i from 1 through 5, an inner loop prints i stars. How many stars are printed in total?",
    "15|10|25|5",
    "The counts form an arithmetic sum, 1 + 2 + 3 + 4 + 5 = 15.",
  ],
];
function shuffle<T>(input: T[]) {
  const result = input.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export async function startMock(previous: number) {
  const form =
    previous === 0 ? 1 : previous === 1 ? 0 : Math.floor(Math.random() * 2);
  return {
    form,
    questions: bank.flatMap(([topic, prompt, values], id) =>
      id % 2 === form
        ? [{ id, topic, prompt, options: shuffle(values.split("|")) }]
        : [],
    ),
  };
}
// Self-assessment only. Results never grant XP or change a verified score.
export async function gradeMock(
  form: number,
  picks: Record<number, string>,
): Promise<ReviewItem[]> {
  if (form !== 0 && form !== 1) throw new Error("Invalid paper");
  return bank.flatMap(([topic, prompt, values, explanation], id) => {
    if (id % 2 !== form) return [];
    const options = values.split("|"),
      answer = options[0];
    const selected = options.includes(picks[id]) ? picks[id] : undefined;
    return [
      {
        topic,
        prompt,
        answer,
        selected,
        correct: selected === answer,
        explanation,
      },
    ];
  });
}
