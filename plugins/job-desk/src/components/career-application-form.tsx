import * as React from "react";
import { CheckCircle2, ChevronLeft, Upload, FileText, AlertCircle, Loader2 } from "lucide-react";
import type { CareerJob, JobApplySubmitHandler, ApplicationSubmissionResult } from "../types";
import { JOB_DESK_STYLES } from "./styles";

const CV_ACCEPT =
  ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const CV_MAX_BYTES = 5 * 1024 * 1024;

export interface CareerApplicationFormProps {
  job: Pick<CareerJob, "id" | "title">;
  apiEndpoint?: string;
  onSubmit?: JobApplySubmitHandler;
  getRecaptchaToken?: () => Promise<string | null>;
  showRecaptchaNotice?: boolean;
  backHref?: string;
  onBack?: () => void;
  onSuccess?: (result: ApplicationSubmissionResult) => void;
  className?: string;
  includeStyles?: boolean;
}

export function CareerApplicationForm({
  job,
  apiEndpoint = "/api/forms/career-application",
  onSubmit,
  getRecaptchaToken,
  showRecaptchaNotice = false,
  backHref = "/careers",
  onBack,
  onSuccess,
  className = "",
  includeStyles = true,
}: CareerApplicationFormProps) {
  const [formData, setFormData] = React.useState({
    name: "",
    email: "",
    phone: "",
    currentCity: "",
    resume: "",
    message: "",
  });
  const [cvFile, setCvFile] = React.useState<File | null>(null);
  const [hpField, setHpField] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const cvInputRef = React.useRef<HTMLInputElement>(null);

  const handleCvChange = (file: File | null) => {
    setError(null);
    if (!file) {
      setCvFile(null);
      return;
    }
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".doc") && !lower.endsWith(".docx")) {
      setCvFile(null);
      if (cvInputRef.current) cvInputRef.current.value = "";
      setError("CV must be a PDF or Word document (.pdf, .doc, .docx)");
      return;
    }
    if (file.size > CV_MAX_BYTES) {
      setCvFile(null);
      if (cvInputRef.current) cvInputRef.current.value = "";
      setError("CV file must be 5 MB or smaller");
      return;
    }
    setCvFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!cvFile) {
      setError("Please upload your CV");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      let recaptchaToken: string | null = null;
      if (getRecaptchaToken) {
        recaptchaToken = await getRecaptchaToken();
        if (!recaptchaToken) {
          setError("Security verification failed. Please try again.");
          setIsSubmitting(false);
          return;
        }
      }

      const body = new FormData();
      body.set("jobId", job.id);
      body.set("name", formData.name.trim());
      body.set("email", formData.email.trim());
      body.set("phone", formData.phone.trim());
      body.set("currentCity", formData.currentCity.trim());
      if (formData.resume.trim()) body.set("resume", formData.resume.trim());
      if (formData.message.trim()) body.set("message", formData.message.trim());
      body.set("website", hpField);
      if (recaptchaToken) body.set("recaptchaToken", recaptchaToken);
      body.set("cv", cvFile);

      if (onSubmit) {
        const result = await onSubmit(body);
        if (!result.success) {
          setError(result.error ?? "Unable to submit your application. Please try again.");
          return;
        }
        setSuccess(true);
        if (onSuccess) onSuccess(result);
        return;
      }

      const res = await fetch(apiEndpoint, {
        method: "POST",
        body,
      });

      const data = (await res.json().catch(() => null)) as { error?: string } | null;

      if (!res.ok) {
        setError(data?.error ?? "Unable to submit your application. Please try again.");
        return;
      }

      setSuccess(true);
      if (onSuccess) onSuccess({ success: true });
    } catch {
      setError("Unable to submit your application. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className={`ps-job-desk ${className}`} style={{ maxWidth: "600px", margin: "0 auto", padding: "40px 16px" }}>
        {includeStyles ? <style>{JOB_DESK_STYLES}</style> : null}
        <div className="ps-alert-success">
          <CheckCircle2 size={54} color="#16a34a" style={{ margin: "0 auto 16px auto" }} aria-hidden />
          <h2 style={{ fontSize: "1.5rem", fontWeight: 700, margin: "0 0 8px 0", color: "#166534" }}>
            Application Submitted!
          </h2>
          <p style={{ margin: "0 0 20px 0", fontSize: "15px", color: "#15803d", lineHeight: 1.5 }}>
            Thanks, <strong>{formData.name}</strong>. We received your application for <strong>{job.title}</strong>.
            Our team will review your qualifications and reach out soon.
          </p>
          <div>
            {onBack ? (
              <button type="button" onClick={onBack} className="ps-apply-btn">
                <ChevronLeft size={16} aria-hidden />
                Back to Open Positions
              </button>
            ) : (
              <a href={backHref} className="ps-apply-btn">
                <ChevronLeft size={16} aria-hidden />
                Back to Open Positions
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`ps-job-desk ${className}`} style={{ maxWidth: "680px", margin: "0 auto", padding: "24px 16px" }}>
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
              marginBottom: "12px",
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
              marginBottom: "12px",
            }}
          >
            <ChevronLeft size={16} aria-hidden />
            Back to Open Positions
          </a>
        )}

        <h2 style={{ fontSize: "1.75rem", fontWeight: 700, margin: "0 0 6px 0", color: "#111827" }}>
          Apply for {job.title}
        </h2>
        <p style={{ margin: 0, fontSize: "14px", color: "#6b7280" }}>
          Complete the form below and attach your CV. We review every application carefully.
        </p>
      </div>

      {error ? (
        <div className="ps-alert-error" style={{ marginBottom: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
          <AlertCircle size={18} aria-hidden />
          <span>{error}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        {/* Honeypot field */}
        <div style={{ position: "absolute", left: "-9999px", opacity: 0 }} aria-hidden>
          <label htmlFor="website-hp">Website</label>
          <input
            id="website-hp"
            type="text"
            tabIndex={-1}
            value={hpField}
            onChange={(e) => setHpField(e.target.value)}
            autoComplete="off"
          />
        </div>

        <div>
          <label style={{ display: "block", fontSize: "14px", fontWeight: 600, marginBottom: "6px" }}>
            Full Name *
          </label>
          <input
            type="text"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="John Doe"
            className="ps-form-input"
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px" }}>
          <div>
            <label style={{ display: "block", fontSize: "14px", fontWeight: 600, marginBottom: "6px" }}>
              Email Address *
            </label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="john@example.com"
              className="ps-form-input"
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "14px", fontWeight: 600, marginBottom: "6px" }}>
              Phone Number *
            </label>
            <input
              type="tel"
              required
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="+1 234 567 8900"
              className="ps-form-input"
            />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px" }}>
          <div>
            <label style={{ display: "block", fontSize: "14px", fontWeight: 600, marginBottom: "6px" }}>
              Current City *
            </label>
            <input
              type="text"
              required
              value={formData.currentCity}
              onChange={(e) => setFormData({ ...formData, currentCity: e.target.value })}
              placeholder="e.g. San Francisco / Ahmedabad"
              className="ps-form-input"
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "14px", fontWeight: 600, marginBottom: "6px" }}>
              Portfolio or LinkedIn URL (Optional)
            </label>
            <input
              type="url"
              value={formData.resume}
              onChange={(e) => setFormData({ ...formData, resume: e.target.value })}
              placeholder="https://linkedin.com/in/..."
              className="ps-form-input"
            />
          </div>
        </div>

        <div>
          <label style={{ display: "block", fontSize: "14px", fontWeight: 600, marginBottom: "6px" }}>
            Resume / CV Document * (PDF, DOC, DOCX up to 5MB)
          </label>
          <div
            className="ps-file-dropzone"
            onClick={() => cvInputRef.current?.click()}
          >
            <input
              ref={cvInputRef}
              type="file"
              accept={CV_ACCEPT}
              style={{ display: "none" }}
              onChange={(e) => handleCvChange(e.target.files?.[0] ?? null)}
            />
            {cvFile ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", color: "#0072bc" }}>
                <FileText size={24} aria-hidden />
                <span style={{ fontWeight: 600, fontSize: "14px" }}>{cvFile.name}</span>
                <span style={{ fontSize: "12px", color: "#6b7280" }}>
                  ({(cvFile.size / (1024 * 1024)).toFixed(2)} MB)
                </span>
              </div>
            ) : (
              <div>
                <Upload size={32} color="#9ca3af" style={{ margin: "0 auto 8px auto" }} aria-hidden />
                <p style={{ margin: "0 0 4px 0", fontSize: "14px", fontWeight: 600, color: "#374151" }}>
                  Click to select your CV file
                </p>
                <p style={{ margin: 0, fontSize: "12px", color: "#9ca3af" }}>
                  Supported formats: PDF, DOC, DOCX (Max 5MB)
                </p>
              </div>
            )}
          </div>
        </div>

        <div>
          <label style={{ display: "block", fontSize: "14px", fontWeight: 600, marginBottom: "6px" }}>
            Cover Note / Message (Optional)
          </label>
          <textarea
            rows={4}
            value={formData.message}
            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
            placeholder="Tell us a bit about yourself and why you're interested in this role..."
            className="ps-form-textarea"
          />
        </div>

        {showRecaptchaNotice ? (
          <p style={{ fontSize: "12px", color: "#9ca3af", margin: 0 }}>
            Protected by Google reCAPTCHA. Privacy Policy and Terms of Service apply.
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="ps-apply-btn"
          style={{ width: "100%", padding: "14px 20px", fontSize: "16px", marginTop: "8px" }}
        >
          {isSubmitting ? (
            <>
              <Loader2 size={18} className="animate-spin" aria-hidden />
              Submitting Application...
            </>
          ) : (
            "Submit Application"
          )}
        </button>
      </form>
    </div>
  );
}
