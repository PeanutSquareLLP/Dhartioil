import * as React from "react";
import { MapPin, Clock, Briefcase, Check, ChevronLeft } from "lucide-react";
import type { CareerJob, JobApplySubmitHandler, ApplicationSubmissionResult } from "../types";
import { CareerApplicationForm } from "./career-application-form";
import { jobDescriptionIsHtml } from "./job-description";
import { JOB_DESK_STYLES } from "./styles";

export interface JobDetailViewProps {
  job: CareerJob;
  onBack?: () => void;
  backHref?: string;
  showApplyForm?: boolean;
  onApplyClick?: () => void;
  onSubmitApplication?: JobApplySubmitHandler;
  apiEndpoint?: string;
  getRecaptchaToken?: () => Promise<string | null>;
  onApplicationSuccess?: (result: ApplicationSubmissionResult) => void;
  className?: string;
  includeStyles?: boolean;
}

export function JobDetailView({
  job,
  onBack,
  backHref = "/careers",
  showApplyForm = false,
  onApplyClick,
  onSubmitApplication,
  apiEndpoint,
  getRecaptchaToken,
  onApplicationSuccess,
  className = "",
  includeStyles = true,
}: JobDetailViewProps) {
  const [isApplying, setIsApplying] = React.useState(showApplyForm);

  return (
    <div className={`ps-job-desk ${className}`} style={{ maxWidth: "860px", margin: "0 auto", padding: "32px 16px" }}>
      {includeStyles ? <style>{JOB_DESK_STYLES}</style> : null}

      <div style={{ marginBottom: "24px" }}>
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              background: "none",
              border: "none",
              color: "#6b7280",
              fontSize: "14px",
              cursor: "pointer",
              padding: 0,
              marginBottom: "16px",
            }}
          >
            <ChevronLeft size={16} aria-hidden />
            Back to Open Positions
          </button>
        ) : (
          <a
            href={backHref}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              color: "#6b7280",
              textDecoration: "none",
              fontSize: "14px",
              marginBottom: "16px",
            }}
          >
            <ChevronLeft size={16} aria-hidden />
            Back to Open Positions
          </a>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "12px" }}>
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

        <h1 style={{ fontSize: "2.25rem", fontWeight: 800, margin: "0 0 16px 0", color: "#111827" }}>
          {job.title}
        </h1>
      </div>

      {!isApplying ? (
        <div style={{ background: "#ffffff", border: "1px solid #e5e7eb", borderRadius: "16px", padding: "32px" }}>
          <div style={{ marginBottom: "32px" }}>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0 0 12px 0", color: "#1f2937" }}>
              About the Role
            </h2>
            {jobDescriptionIsHtml(job.description) ? (
              <div
                className="ps-job-description"
                style={{ fontSize: "15px", lineHeight: 1.7, color: "#4b5563" }}
                dangerouslySetInnerHTML={{ __html: job.description }}
              />
            ) : (
              <p style={{ fontSize: "15px", lineHeight: 1.7, color: "#4b5563", margin: 0, whiteSpace: "pre-line" }}>
                {job.description}
              </p>
            )}
          </div>

          {job.requirements && job.requirements.length > 0 ? (
            <div style={{ marginBottom: "36px" }}>
              <h2 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0 0 16px 0", color: "#1f2937" }}>
                Key Responsibilities & Requirements
              </h2>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "12px" }}>
                {job.requirements.map((req, idx) => (
                  <li key={idx} style={{ display: "flex", alignItems: "flex-start", gap: "12px", fontSize: "15px", color: "#4b5563", lineHeight: 1.5 }}>
                    <span style={{ display: "inline-flex", padding: "4px", borderRadius: "50%", background: "#ecfdf5", color: "#10b981", marginTop: "2px", flexShrink: 0 }}>
                      <Check size={14} aria-hidden />
                    </span>
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div style={{ borderTop: "1px solid #f3f4f6", paddingTop: "24px", display: "flex", justifyContent: "flex-start" }}>
            <button
              type="button"
              onClick={() => {
                if (onApplyClick) onApplyClick();
                else setIsApplying(true);
              }}
              className="ps-apply-btn"
              style={{ padding: "12px 32px", fontSize: "16px" }}
            >
              Apply for this Position
            </button>
          </div>
        </div>
      ) : (
        <div style={{ background: "#ffffff", border: "1px solid #e5e7eb", borderRadius: "16px", padding: "32px" }}>
          <CareerApplicationForm
            job={job}
            onSubmit={onSubmitApplication}
            apiEndpoint={apiEndpoint}
            getRecaptchaToken={getRecaptchaToken}
            onSuccess={onApplicationSuccess}
            onBack={() => setIsApplying(false)}
            includeStyles={false}
          />
        </div>
      )}
    </div>
  );
}
