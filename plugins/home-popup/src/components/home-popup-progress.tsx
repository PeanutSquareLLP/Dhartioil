"use client";

interface HomePopupProgressProps {
  currentStep: number;
  totalSteps: number;
}

export function HomePopupProgress({ currentStep, totalSteps }: HomePopupProgressProps) {
  const percentage = Math.min(100, Math.round(((currentStep + 1) / totalSteps) * 100));

  return (
    <div className="home-popup-progress" aria-hidden="true">
      <div className="home-popup-progress__track">
        <div className="home-popup-progress__bar" style={{ width: `${percentage}%` }} />
      </div>
      <p className="home-popup-progress__label">
        Step {currentStep + 1} of {totalSteps}
      </p>
    </div>
  );
}
