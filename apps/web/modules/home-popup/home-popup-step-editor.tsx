"use client";

import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createHomePopupOption,
  HOME_POPUP_MAX_OPTIONS_PER_STEP,
  HOME_POPUP_MIN_OPTIONS_PER_STEP,
  isHomePopupFormStep,
  type HomePopupOption,
  type HomePopupStep,
} from "@/lib/forms/home-popup-schema";
import { cn } from "@/lib/utils";

type HomePopupStepEditorProps = {
  step: HomePopupStep;
  stepIndex: number;
  onChange: (step: HomePopupStep) => void;
  disabled?: boolean;
};

export function HomePopupStepEditor({
  step,
  stepIndex,
  onChange,
  disabled,
}: HomePopupStepEditorProps) {
  const isFormStep = isHomePopupFormStep(stepIndex);

  const updateOption = (optionIndex: number, option: HomePopupOption) => {
    const options = step.options.map((item, index) => (index === optionIndex ? option : item));
    onChange({ ...step, options });
  };

  const addOption = () => {
    if (step.options.length >= HOME_POPUP_MAX_OPTIONS_PER_STEP) return;
    const nextOption = createHomePopupOption(stepIndex, step.options.length);
    onChange({ ...step, options: [...step.options, nextOption] });
  };

  const removeOption = (optionIndex: number) => {
    if (step.options.length <= HOME_POPUP_MIN_OPTIONS_PER_STEP) return;
    onChange({
      ...step,
      options: step.options.filter((_, index) => index !== optionIndex),
    });
  };

  const canAddOption = step.options.length < HOME_POPUP_MAX_OPTIONS_PER_STEP;
  const canRemoveOption = step.options.length > HOME_POPUP_MIN_OPTIONS_PER_STEP;

  return (
    <div className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          Step {stepIndex + 1}
          {isFormStep ? (
            <span className="ml-2 rounded-full bg-[#0072bc]/10 px-2 py-0.5 text-xs font-medium text-[#0072bc]">
              Contact form
            </span>
          ) : null}
        </h3>
        {!isFormStep ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {step.options.length} / {HOME_POPUP_MAX_OPTIONS_PER_STEP} option(s)
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addOption}
              disabled={disabled || !canAddOption}
            >
              <Plus className="mr-1 size-4" />
              Add option
            </Button>
          </div>
        ) : null}
      </div>

      {isFormStep ? (
        <p className="rounded-md border border-dashed bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          This step shows the contact form on the website (name, email, phone, consent). Edit the
          title and description above; form fields use the labels from General settings.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`step-${stepIndex}-title`}>Title</Label>
          <Input
            id={`step-${stepIndex}-title`}
            value={step.title}
            onChange={(e) => onChange({ ...step, title: e.target.value })}
            disabled={disabled}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor={`step-${stepIndex}-description`}>Description</Label>
          <Textarea
            id={`step-${stepIndex}-description`}
            value={step.description ?? ""}
            onChange={(e) => onChange({ ...step, description: e.target.value })}
            rows={2}
            disabled={disabled}
          />
        </div>
      </div>

      {!isFormStep ? (
        <div className="space-y-4">
          {step.options.map((option, optionIndex) => (
          <div key={option.id} className="space-y-2 rounded-md border border-dashed p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Option {optionIndex + 1}
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => removeOption(optionIndex)}
                disabled={disabled || !canRemoveOption}
                aria-label={`Delete option ${optionIndex + 1}`}
              >
                <Trash2 className="mr-1 size-4" />
                Delete
              </Button>
            </div>
            <Label htmlFor={`step-${stepIndex}-option-${optionIndex}-label`}>Label</Label>
            <Input
              id={`step-${stepIndex}-option-${optionIndex}-label`}
              value={option.label}
              onChange={(e) => updateOption(optionIndex, { ...option, label: e.target.value })}
              placeholder="Option label shown in the popup"
              disabled={disabled}
            />
          </div>
        ))}
        </div>
      ) : null}
    </div>
  );
}

export function HomePopupStepsList({
  steps,
  onChange,
  disabled,
}: {
  steps: HomePopupStep[];
  onChange: (steps: HomePopupStep[]) => void;
  disabled?: boolean;
}) {
  return (
    <div className={cn("space-y-4", disabled && "opacity-60")}>
      {steps.map((step, index) => (
        <HomePopupStepEditor
          key={step.id}
          step={step}
          stepIndex={index}
          onChange={(next) => {
            const updated = steps.map((item, i) => (i === index ? next : item));
            onChange(updated);
          }}
          disabled={disabled}
        />
      ))}
    </div>
  );
}
