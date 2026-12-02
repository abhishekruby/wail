export function GhostError({
  line,
  explanation,
  buttonLabel,
  onAction,
}: {
  line: string;
  explanation: string;
  buttonLabel: string;
  onAction: () => void;
}) {
  return (
    <div class="ghost-error">
      <p class="ghost-line">{line}</p>
      <p class="explanation">{explanation}</p>
      <button class="btn" onClick={onAction}>
        {buttonLabel}
      </button>
    </div>
  );
}
