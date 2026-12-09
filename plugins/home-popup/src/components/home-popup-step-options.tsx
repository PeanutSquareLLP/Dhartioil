"use client";

import type { HomePopupOption, HomePopupStep } from "../types";

interface HomePopupStepOptionsProps {
  step: HomePopupStep;
  selectedOptionId: string | null;
  onSelect: (option: HomePopupOption) => void;
}

function getColsClass(count: number): string {
  if (count <= 1) return "home-popup-options--cols-1";
  if (count === 2) return "home-popup-options--cols-2";
  if (count === 3) return "home-popup-options--cols-3";
  if (count === 4) return "home-popup-options--cols-4";
  return "home-popup-options--cols-many";
}

export function HomePopupStepOptions({
  step,
  selectedOptionId,
  onSelect,
}: HomePopupStepOptionsProps) {
  const colsClass = getColsClass(step.options.length);

  return (
    <div className={`home-popup-options ${colsClass}`} role="radiogroup" aria-label={step.title}>
      {step.options.map((option) => {
        const isSelected = selectedOptionId === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            className={`home-popup-option home-popup-option--text ${
              isSelected ? "home-popup-option--active" : ""
            }`.trim()}
            onClick={() => onSelect(option)}
          >
            <span className="home-popup-option__label">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
