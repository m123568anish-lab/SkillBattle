import "server-only";

type Question = [string, string, number, string];
const bank: Question[] = [
  [
    "A team closes 72 tickets in 6 hours. At the same rate, how long will 114 tickets take?",
    "8 h 30 min|9 h 30 min|10 h|10 h 30 min",
    1,
    "The team closes 12 tickets per hour. Divide 114 by 12 to get 9.5 hours, or 9 hours 30 minutes.",
  ],
  [
    "Dev finishes before Mira. Ali finishes after Mira but before Sam. Who finishes second?",
    "Dev|Ali|Sam|Mira",
    3,
    "The only possible order is Dev, Mira, Ali, Sam. Mira is second.",
  ],
  [
    "In [4, 2, 4, 1, 2], every value except one appears twice. Which one-pass, constant-space method gives the unique value?",
    "XOR all values|Sum all values|Find the largest|Count frequencies in a map",
    0,
    "Equal pairs cancel under XOR, leaving 1. A frequency map can also find it, but its storage grows with the number of distinct values.",
  ],
  [
    "A laptop costs ₹48,000 after a 20% discount. What was its original price?",
    "₹57,600|₹59,000|₹60,000|₹62,400",
    2,
    "The sale price is 80% of the original. Divide ₹48,000 by 0.8.",
  ],
  [
    "A starts at 9 am. B starts 45 minutes later. C starts halfway between A and B. When does C start?",
    "9:22:30 am|9:20 am|9:25 am|9:30 am",
    0,
    "Half of 45 minutes is 22 minutes and 30 seconds. Add this to 9 am.",
  ],
  [
    "A queue receives A, B and C in that order. Remove one item, add D, then remove one more. What is now at the front?",
    "A|B|C|D",
    2,
    "A queue removes the oldest entry first. Removing A and then B leaves C ahead of D.",
  ],
  [
    "A car travels 60 km at 30 km/h and returns at 60 km/h. Find its average speed for the round trip.",
    "45 km/h|50 km/h|35 km/h|40 km/h",
    3,
    "Travel time is 2 hours out and 1 hour back. Divide 120 km by 3 hours.",
  ],
  [
    "All mentors are engineers. Some engineers are writers. What must be true?",
    "All writers mentor|Some writers are engineers|No mentor writes|All engineers mentor",
    1,
    "The second statement guarantees at least one person who is both an engineer and a writer. Their mentor status is unknown.",
  ],
  [
    "A sorted array holds 1,023 distinct values. At most how many midpoint checks does standard binary search need to find an existing value?",
    "9|10|11|512",
    1,
    "A balanced search tree with 10 levels holds 2¹⁰ − 1 = 1,023 values. The deepest successful search checks 10 midpoints.",
  ],
  [
    "The average of five scores is 72. Four scores total 295. What is the fifth score?",
    "65|70|75|85",
    0,
    "Five scores total 5 × 72 = 360. Subtract 295 to get 65.",
  ],
  [
    "Exactly one of P and Q runs. R runs only if Q runs. P runs. Which statement follows?",
    "R runs|Q runs|Neither Q nor R runs|R may or may not run",
    2,
    "P excludes Q. Since R requires Q, R cannot run either.",
  ],
  [
    "An empty stack receives push(5), push(8), pop(), push(3). What does the next pop() return?",
    "5|8|Nothing|3",
    3,
    "The first pop removes 8. Pushing 3 puts it on top of 5, so the next pop returns 3.",
  ],
  [
    "Two printers complete the same job independently in 10 and 15 minutes. How long together if they split the work perfectly?",
    "5 minutes|6 minutes|8 minutes|12.5 minutes",
    1,
    "The combined rate is 1/10 + 1/15 = 1/6 of the job per minute.",
  ],
  [
    "Neha walks 4 km north, 3 km east and 4 km south. Where is she relative to the start?",
    "4 km north|3 km west|5 km northeast|3 km east",
    3,
    "The north and south distances cancel. Only the 3 km eastward movement remains.",
  ],
  [
    "A database table has four rows. Column bonus contains 0, NULL, 500, NULL. What does SELECT COUNT(bonus) return?",
    "2|4|1|500",
    0,
    "COUNT(column) ignores NULL but includes zero. COUNT(*) would count all four rows.",
  ],
  [
    "A bag holds 3 red and 2 blue tokens. Draw two without replacement. What is the probability both are red?",
    "9/25|1/5|3/10|3/5",
    2,
    "Multiply 3/5 for the first red by 2/4 for the second. The result is 6/20 = 3/10.",
  ],
  [
    "Four people sit in a row. K is at the left end. M is immediately right of K. N is at the right end. Who is third from the left?",
    "L|M|N|K",
    0,
    "The occupied positions are K first, M second and N fourth. Only the third seat remains for L.",
  ],
  [
    "A loop starts at i = 81 and divides i by 3 after each iteration. How many iterations execute while i > 1?",
    "3|5|4|27",
    2,
    "The body runs for 81, 27, 9 and 3. The next value is 1, which fails the condition.",
  ],
  [
    "An internship pays ₹18,000 monthly. A student saves 25% and spends half the remainder on rent. How much is left after savings and rent?",
    "₹4,500|₹9,000|₹7,500|₹6,750",
    3,
    "Savings are ₹4,500. Of the remaining ₹13,500, half goes to rent and half remains.",
  ],
  [
    "A release needs both security and QA approval. QA has approved it. Security has not. Can it be released now?",
    "Yes, QA is enough|No, security approval is missing|Yes, either approval works|Only if QA approves twice",
    1,
    "Both conditions must be true. A second QA approval cannot replace the missing security approval.",
  ],
  [
    "For a zero-indexed array [2, 5, 1, 7], prefix[i] stores the sum through index i inclusive. What is prefix[3] − prefix[0]?",
    "15|13|8|6",
    1,
    "The total is 15. Subtracting the first value 2 leaves the sum of indices 1 to 3, which is 13.",
  ],
];

export function paper(set: number) {
  return bank
    .slice(set * 3, set * 3 + 3)
    .map(([prompt, choices], i) => ({
      prompt,
      options: choices.split("|"),
      topic: ["Aptitude", "Reasoning", "Coding"][i],
    }));
}
export function solutions(set: number) {
  return bank
    .slice(set * 3, set * 3 + 3)
    .map(([, , answer, why]) => ({ answer, why }));
}
