export default function BattleRoomLoading() {
  return (
    <div className="flex items-center gap-3 py-12 text-sm text-[var(--text-muted)]">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
      Connecting to battle room…
    </div>
  );
}
