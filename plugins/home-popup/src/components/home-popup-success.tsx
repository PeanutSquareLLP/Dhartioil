"use client";

import { Check } from "lucide-react";

interface HomePopupSuccessProps {
  title: string;
  message: string;
}

export function HomePopupSuccess({ title, message }: HomePopupSuccessProps) {
  return (
    <div className="home-popup-success" role="status" aria-live="polite">
      <div className="home-popup-success__icon">
        <Check className="size-7" strokeWidth={2.5} />
      </div>
      <h2 className="home-popup-success__title">{title}</h2>
      <p className="home-popup-success__message">{message}</p>
    </div>
  );
}
