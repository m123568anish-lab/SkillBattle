"""Short, deterministic lessons for students without a working language model."""
import re

LESSONS = [
    (r"dynamic programming|\bdp\b|memoiz", "Dynamic programming", "Describe a state, its base case and the smaller states it needs. For stairs with steps of 1 or 2, ways[0] = ways[1] = 1 and ways[n] = ways[n-1] + ways[n-2]. Keep just the last two totals to use constant space.", "List the five routes up four stairs, then implement the recurrence."),
    (r"dijkstra|shortest path", "Shortest paths", "For nonnegative edge weights, start with distance zero at the source and infinity elsewhere. Pop the smallest distance from a min-heap, ignore outdated entries and relax outgoing edges. For unit weights, a FIFO queue suffices.", "Trace A→B (5), A→C (2), C→B (1). The best distance to B becomes 3."),
    (r"binary search|lower bound", "Binary search", "On a sorted array, keep [lo, hi) with hi = len(a). While lo < hi, set mid = (lo + hi) // 2. If a[mid] < target, set lo = mid + 1. Otherwise set hi = mid. The result is the first position with value at least target, or len(a).", "Find the first 4 in [1, 4, 4, 9]. Test a target above 9 too."),
    (r"\bsql\b|index|query|database", "SQL performance", "Inspect the query plan and compare rows scanned with rows returned. For WHERE student_id = ? ORDER BY created_at DESC, try a composite index on (student_id, created_at). Check write costs and retest with the same inputs.", "Compare timings and plans before and after indexing. Explain why a full scan may still win on a small table."),
    (r"tree|graph|traversal|\bbfs\b|\bdfs\b", "Traversal", "Use BFS for levels and shortest unweighted paths. Use DFS for exploring a branch fully. For graphs, mark a node visited when scheduling it to avoid repeated work. Both take O(V + E) with adjacency lists.", "Trace a graph where A links to B and C, and both lead to D. Check that D is visited once."),
    (r"system design|shortener|scalab", "Design a URL shortener", "Start with create and redirect operations. Map a unique short code to the destination, enforce uniqueness in storage and retry collisions. Cache popular redirects and specify expiry and abuse controls.", "Draw the read path and describe what happens when the cache is down."),
    (r"big\s*o|complexity|runtime", "Time and space complexity", "Count how work grows when the input doubles. A scan is O(n), two full nested scans are O(n²), and halving the search interval gives O(log n). A set can trade O(n) space for expected linear-time duplicate detection.", "Compare scanning all pairs with storing previously seen values. Explain which is preferable if memory is limited."),
    (r"aptitude|reasoning|percentage|ratio", "Quantitative reasoning", "Translate percentage changes into multipliers. A 20% gain followed by a 20% loss leaves 1.2 × 0.8 = 0.96, a 4% loss.", "Try the same calculation with 25%, then complete an Aptitude round."),
    (r"interview|placement|faang|resume", "Placement rehearsal", "Choose a project and explain the problem, your individual contribution, one tradeoff and a measured result. Practice explaining your algorithm and its edge cases before coding.", "Record a 60-second answer. Remove one vague claim and replace it with concrete evidence."),
    (r"array|sum|hash|pair", "Array problems", "For a target pair sum, scan once. Check whether target minus the current value has been seen before storing the current index. This avoids using the same index twice.", "Trace [3, 3] with target 6, then test an array with no solution."),
]


def guidance(message, ctx):
    for pattern, title, explanation, exercise in LESSONS:
        if re.search(pattern, message, re.I):
            return f"{title}\n\n{explanation}\n\nTry this exercise\n{exercise}"
    focus = (ctx["current_tasks"] or ctx["weak_topics"] or ["a five-question MCQ round"])[0]
    return (f"I don’t have a prepared lesson for that question. Your next practice goal is {focus}. "
            "Spend 10 minutes attempting it, then explain one mistake in your own words. "
            "I can guide you through binary search, graphs, SQL, Big O, dynamic programming, aptitude or interviews.")
