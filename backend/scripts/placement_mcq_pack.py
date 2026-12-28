"""Original campus placement practice. Run python -m scripts.placement_mcq_pack to validate only."""
import argparse
import asyncio
from sqlalchemy import select
from app.models.question import Question

# Topic, title, prompt, options, key and worked reasoning. No employer attribution.
DS = "Algorithms & Data Structures"
SQL = "SQL"
JS = "JavaScript"
SD = "System Design"
PACK = [
    (DS, "First matching position", "A sorted array contains [2, 4, 4, 4, 8]. A binary search must return the first index of 4. When a midpoint matches, what should it do?",
     ["Stop immediately", "Save the index and search left", "Search only to the right", "Discard both halves"], "B",
     "An equal element might occur earlier. Keep the midpoint as a candidate and move the upper bound left. The final zero-based index is 1."),
    (DS, "Request window", "A service records 100,000 request latencies. Which structure can find the maximum in every consecutive window of 100 requests in O(n) total time?",
     ["A sorted array rebuilt per window", "A stack of all values", "A decreasing deque of indices", "A max heap with lazy deletion"], "C",
     "Remove expired indices at the front and smaller latencies at the back. The front holds the maximum. Each index enters and leaves at most once."),
    (DS, "Referral links", "An unweighted referral graph may contain cycles. Which traversal finds the fewest links from one student to every reachable student?",
     ["Breadth-first search with a visited set", "Depth-first search stopping on first visit", "Inorder traversal", "Topological sorting"], "A",
     "A FIFO queue visits nodes in layers of increasing distance. Marking each node when enqueued prevents cycles from adding it again."),
    (DS, "Build order", "Modules A and B must finish before C. C must finish before D. With unlimited workers, durations are A=3, B=5, C=2, D=4 minutes. What is the shortest build time?",
     ["9 minutes", "14 minutes", "10 minutes", "11 minutes"], "D",
     "A and B run together, so C starts at minute 5, not minute 8. C finishes at 7 and D finishes at 11."),
    (DS, "Daily balance", "Daily changes are [3, -1, -2, 5]. How many nonempty contiguous ranges sum to zero?",
     ["0", "1", "2", "3"], "B",
     "Prefix sums including the initial zero are 0, 3, 2, 0, 5. Only zero repeats. The first three changes form the single qualifying range."),
    (DS, "Leaderboard stream", "You need the largest 20 scores seen so far from a stream of millions, with O(20) storage. Which strategy works?",
     ["Keep a max heap and remove its largest on overflow", "Keep the latest 20", "Keep a min heap and remove its smallest on overflow", "Keep only the running average"], "C",
     "Once the heap contains 20 values, its smallest is the cutoff. Remove the minimum after each insertion that exceeds capacity, retaining the largest 20."),
    (DS, "Queue with two stacks", "Enqueue A, B, C into a FIFO queue. Dequeue once, enqueue D, then dequeue again. Which item leaves second?",
     ["D", "C", "A", "B"],
     "D", "The first removal takes A, leaving B and C. D joins at the back, so B is next. A two-stack implementation transfers only when its output stack is empty."),
    (DS, "Request lookup", "A hash table uses separate chaining. All n distinct keys collide in the same bucket. What is the worst-case time for an unsuccessful lookup using a linked list?",
     ["O(n)", "O(1)", "O(log n)", "O(n log n)"], "A",
     "The hash locates one bucket quickly, but an absent key requires checking every entry in its chain. A single chain can contain all n keys."),
    (DS, "Sorted interview slots", "Two already sorted lists contain 6 and 9 interview times. In the worst case, how many pairwise comparisons does the standard two-pointer merge make?",
     ["9", "15", "14", "54"], "C",
     "Each comparison places one item. After 14 placements only one remains, so it can be copied without another comparison. Interleaving can attain this bound."),
    (DS, "Loop growth", "A loop starts with i = 1 and doubles i after each iteration while i < 1000. How many iterations execute?",
     ["9", "10", "11", "500"], "B",
     "The body runs at powers of two from 1 through 512. These are exponents 0 through 9. The next value, 1024, fails the condition."),
    (SQL, "Applicants without interviews", "A LEFT JOIN keeps three applicants. One has two interviews, one has one, and one has none. What do COUNT(*) and COUNT(interview.id) return if real IDs are non-null?",
     ["3 and 3", "4 and 4", "3 and 2", "4 and 3"], "D",
     "The join produces two rows, one row and a null-extended row. COUNT(*) includes all four. COUNT(interview.id) skips the null."),
    (SQL, "Second distinct salary", "Salaries are 90, 90, 80 and 70. Which window expression gives both 90s rank 1 and 80 rank 2?",
     ["DENSE_RANK() OVER (ORDER BY salary DESC)", "RANK() OVER (ORDER BY salary DESC)", "ROW_NUMBER() OVER (ORDER BY salary DESC)", "COUNT(*) OVER ()"], "A",
     "DENSE_RANK assigns consecutive ranks to distinct salaries. RANK skips to 3 after two first places, and ROW_NUMBER splits the tie."),
    (SQL, "Department eligibility", "Only departments with at least five applicants should appear after GROUP BY department_id. Which clause applies this condition?",
     ["WHERE COUNT(*) >= 5", "ORDER BY COUNT(*)", "HAVING COUNT(*) >= 5", "LIMIT 5"], "C",
     "WHERE filters individual rows before aggregation. HAVING filters groups after the group count has been computed."),
    (SQL, "Average score", "Scores are 60, NULL and 90. What is AVG(score) when nulls are left unchanged?",
     ["50", "75", "NULL", "150"], "B",
     "AVG excludes null inputs. The sum is 150 and the number of observed scores is 2. Replacing NULL with zero would instead give 50."),
    (SQL, "Application uniqueness", "Students may apply to many jobs but only once per job. Both IDs are non-null. Which constraint enforces exactly that rule?",
     ["UNIQUE(student_id)", "UNIQUE(job_id)", "UNIQUE(application_id)", "UNIQUE(student_id, job_id)"], "D",
     "Only the pair must be unique. A single-column constraint would block legitimate applications, and a unique application ID alone permits duplicate pairs."),
    (JS, "Event loop order", "In a browser, a script logs A, schedules a zero-delay timer to log B, queues a resolved Promise callback to log C, and logs D. What is the order?",
     ["A D C B", "A B C D", "A C D B", "A D B C"], "A",
     "The synchronous statements log A and D first. Promise callbacks run in the microtask checkpoint before the next timer task, so C precedes B."),
    (JS, "Nested object copy", "const a = {prefs: {dark: false}}; const b = {...a}; b.prefs.dark = true; What is a.prefs.dark?",
     ["false", "undefined", "true", "A TypeError is thrown"], "C",
     "Object spread copies only the outer object. Both objects still reference the same prefs object, so changing its property is visible through a."),
    (JS, "Preserving a zero score", "A score may legitimately be zero. Which expression uses 100 only for null or undefined?",
     ["score || 100", "score ?? 100", "score && 100", "score ? score : 100"], "B",
     "Nullish coalescing checks only null and undefined. Logical OR and the truthiness conditional would incorrectly replace a valid zero."),
    (JS, "Callback values", "What does [1, 2, 3, 4].filter(x => x % 2 === 0).map(x => x * 3) produce?",
     ["[3, 6, 9, 12]", "[2, 4]", "[3, 9]", "[6, 12]"], "D",
     "Filtering keeps 2 and 4. Mapping triples each retained value, producing 6 and 12 without modifying the original array."),
    (JS, "String conversion", "What is the result of the JavaScript expression 2 + 3 + '4'?",
     ["'54'", "9", "'234'", "NaN"], "A",
     "Addition is evaluated left to right. The first two numbers sum to 5, then the string operand makes the final operation concatenate 5 and 4."),
    (SD, "Retrying an application", "A client loses the response after a job application is saved. What lets the API safely identify a retry of that exact operation?",
     ["A fresh random key per retry", "A longer client timeout", "A stable idempotency key with an atomically stored outcome", "Disabling HTTP caching"], "C",
     "The server can return the stored result for the same key and request. Atomic registration prevents two concurrent retries from both creating records."),
    (SD, "Cache traffic", "A catalog receives 2,000 reads per second. With a 92% cache hit rate and one database read per miss, how many database reads per second are expected?",
     ["1,840", "160", "80", "920"], "B",
     "The miss rate is 8%. Multiply 2,000 by 0.08 to obtain 160 database reads. The other 1,840 requests are served from cache."),
    (SD, "Queue backlog", "A queue starts empty. Jobs arrive at 120 per minute and workers process 100 per minute continuously. How many jobs are waiting after 15 minutes?",
     ["20", "1,500", "1,800", "300"], "D",
     "The backlog grows by 20 jobs per minute. Over 15 minutes that adds 300 jobs. Total arrivals alone ignore the work already completed."),
    (SD, "Reading a saved profile", "An asynchronous replica can lag behind the primary. A student must see their just-saved profile immediately. Which read strategy meets that requirement?",
     ["Read from the primary after the save", "Choose a random replica", "Extend the old cache lifetime", "Delay every read by one millisecond"], "A",
     "The committed update is available at the primary. A replica or stale cache may still return the previous profile, and an arbitrary delay does not guarantee replication."),
    (SD, "Burst handling", "A report takes 45 seconds to generate. The API must acknowledge within one second while preserving accepted jobs through a worker restart. Which design fits?",
     ["Run the entire report in the HTTP handler", "Store requests in a local array", "Persist a job in a durable queue and return a job ID", "Drop requests during bursts"], "C",
     "A durable queue records work before acknowledgement. The client can poll the job ID and another worker can resume unfinished work after a restart."),
]


def questions():
    for topic, title, prompt, options, key, explanation in PACK:
        if len(set(options)) != 4 or key not in ("A", "B", "C", "D") or not explanation:
            raise ValueError(title)
        yield Question(
            title=title, slug="qubira-placement-" + title.lower().replace(" ", "-"),
            description=prompt, skill_category=topic, topic=topic, difficulty="medium",
            question_type="mcq", options=[{"key": k, "text": text} for k, text in zip("ABCD", options)],
            correct_option=key, explanation=explanation, source_classification="ai-generated",
            is_ai_generated=True, is_validated=True, is_active=True,
        )


async def insert_missing(db):
    items = list(questions())
    existing = await db.execute(select(Question.slug, Question.title, Question.description).where(
        Question.slug.in_([q.slug for q in items]) | Question.title.in_([q.title for q in items]) |
        Question.description.in_([q.description for q in items])))
    used = {value for row in existing for value in row}
    fresh = [q for q in items if not used.intersection((q.slug, q.title, q.description))]
    db.add_all(fresh)
    await db.flush()
    return len(fresh)


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    if not parser.parse_args().apply:
        print(f"{len(list(questions()))} questions checked. No database changes.")
        return
    from app.database.session import AsyncSessionLocal
    async with AsyncSessionLocal() as db, db.begin():
        print(f"Adding {await insert_missing(db)} questions.")


if __name__ == "__main__":
    asyncio.run(main())
