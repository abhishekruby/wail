/**
 * StepBar component (FR4.5)
 * Shows Role → Clue → Talk → Vote progress.
 */

import { h } from 'preact';
import { useI18n } from './i18n/use-i18n.js';

interface StepBarProps {
  active: 'role' | 'clue' | 'talk' | 'vote';
}

export function StepBar({ active }: StepBarProps) {
  const { t } = useI18n();

  const steps = [
    { key: 'role', label: t.stepRole },
    { key: 'clue', label: t.stepClue },
    { key: 'talk', label: t.stepTalk },
    { key: 'vote', label: t.stepVote },
  ];

  const activeIndex = steps.findIndex((s) => s.key === active);

  return (
    <div class="step-bar">
      {steps.map((step, i) => (
        <div
          key={step.key}
          class={`step ${i === activeIndex ? 'on' : ''} ${i < activeIndex ? 'done' : ''}`}
        >
          {step.label}
        </div>
      ))}
    </div>
  );
}
