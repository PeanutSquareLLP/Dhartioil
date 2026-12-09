import * as React from "react";
import { MapPin, Clock, Briefcase, ChevronRight } from "lucide-react";
import type { CareerJob } from "../types";
import { jobDescriptionToPlainText } from "./job-description";
import { JOB_DESK_STYLES } from "./styles";

export interface JobCardProps {
  job: CareerJob;
  applyHref?: string;
  onApply?: (job: CareerJob) => void;
  applyText?: string;
  className?: string;
  includeStyles?: boolean;
}

export function JobCard({
  job,
  applyHref,
  onApply,
  applyText = "Apply Now",
  className = "",
  includeStyles = false,
}: JobCardProps) {
  const handleClick = (e: React.MouseEvent) => {
    if (onApply) {
      if (!applyHref) e.preventDefault();
      onApply(job);
    }
  };

  const defaultHref = `/careers/apply?job=${encodeURIComponent(job.id)}`;
  const finalHref = applyHref ?? defaultHref;

  return (
    <div className={`ps-job-desk ${className}`}>
      {includeStyles ? <style>{JOB_DESK_STYLES}</style> : null}
      <div className="ps-job-card">
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "8px" }}>
            <span className="ps-badge">{job.department}</span>
            <span className="ps-meta-pill">
              <MapPin size={14} aria-hidden />
              {job.location}
            </span>
            <span className="ps-meta-pill">
              <Clock size={14} aria-hidden />
              {job.type}
            </span>
            <span className="ps-meta-pill">
              <Briefcase size={14} aria-hidden />
              {job.experience}
            </span>
          </div>

          <h3 style={{ margin: "4px 0 8px 0", fontSize: "1.25rem", fontWeight: 700, color: "#111827" }}>
            {job.title}
          </h3>

          <p style={{ margin: 0, fontSize: "0.95rem", color: "#4b5563", lineHeight: 1.5, maxWidth: "680px" }}>
            {jobDescriptionToPlainText(job.description)}
          </p>
        </div>

        <div style={{ flexShrink: 0 }}>
          {applyHref || !onApply ? (
            <a href={finalHref} onClick={handleClick} className="ps-apply-btn">
              {applyText}
              <ChevronRight size={16} aria-hidden />
            </a>
          ) : (
            <button type="button" onClick={handleClick} className="ps-apply-btn">
              {applyText}
              <ChevronRight size={16} aria-hidden />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
