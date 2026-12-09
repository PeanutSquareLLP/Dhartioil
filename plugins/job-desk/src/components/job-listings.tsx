import * as React from "react";
import { Search } from "lucide-react";
import type { CareerJob } from "../types";
import { JobCard } from "./job-card";
import { jobDescriptionToPlainText } from "./job-description";
import { JOB_DESK_STYLES } from "./styles";

export interface JobListingsProps {
  jobs: CareerJob[];
  heading?: string;
  subheading?: string;
  applyHref?: (job: CareerJob) => string;
  onApply?: (job: CareerJob) => void;
  showSearch?: boolean;
  emptyMessage?: string;
  className?: string;
  includeStyles?: boolean;
}

export function JobListings({
  jobs,
  heading = "Explore Open Roles",
  subheading = "Join Our Team",
  applyHref,
  onApply,
  showSearch = true,
  emptyMessage = "No open roles matching your selected filter. Check back soon!",
  className = "",
  includeStyles = true,
}: JobListingsProps) {
  const [selectedDept, setSelectedDept] = React.useState<string>("All");
  const [searchQuery, setSearchQuery] = React.useState<string>("");

  const departments = React.useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((job) => {
      if (job.department) set.add(job.department);
    });
    return ["All", ...Array.from(set).sort()];
  }, [jobs]);

  const filteredJobs = React.useMemo(() => {
    return jobs.filter((job) => {
      const matchesDept = selectedDept === "All" || job.department === selectedDept;
      if (!matchesDept) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        job.title.toLowerCase().includes(q) ||
        job.department.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        jobDescriptionToPlainText(job.description).toLowerCase().includes(q)
      );
    });
  }, [jobs, selectedDept, searchQuery]);

  return (
    <div className={`ps-job-desk ${className}`} style={{ width: "100%", maxWidth: "1100px", margin: "0 auto", padding: "24px 16px" }}>
      {includeStyles ? <style>{JOB_DESK_STYLES}</style> : null}

      <div style={{ textAlign: "center", marginBottom: "40px" }}>
        {subheading ? (
          <div style={{ fontSize: "14px", fontWeight: 600, color: "#0072bc", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "8px" }}>
            {subheading}
          </div>
        ) : null}
        <h2 style={{ fontSize: "2rem", fontWeight: 800, margin: "0 0 16px 0", color: "#111827" }}>
          {heading}
        </h2>

        {showSearch ? (
          <div style={{ maxWidth: "420px", margin: "0 auto 24px auto", position: "relative" }}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, department, location..."
              className="ps-form-input"
              style={{ paddingLeft: "40px" }}
            />
            <Search
              size={18}
              style={{ position: "absolute", left: "14px", top: "50%", transform: "translateY(-50%)", color: "#9ca3af" }}
              aria-hidden
            />
          </div>
        ) : null}

        {departments.length > 2 ? (
          <div style={{ display: "flex", justifyContent: "center", gap: "8px", flexWrap: "wrap", marginTop: "16px" }}>
            {departments.map((dept) => {
              const isActive = selectedDept === dept;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setSelectedDept(dept)}
                  style={{
                    padding: "8px 20px",
                    borderRadius: "9999px",
                    fontSize: "14px",
                    fontWeight: 600,
                    cursor: "pointer",
                    border: isActive ? "1px solid #0072bc" : "1px solid #e5e7eb",
                    background: isActive ? "#0072bc" : "#ffffff",
                    color: isActive ? "#ffffff" : "#4b5563",
                    transition: "all 0.2s ease",
                  }}
                >
                  {dept}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        {filteredJobs.map((job) => (
          <JobCard
            key={job.id}
            job={job}
            applyHref={applyHref ? applyHref(job) : undefined}
            onApply={onApply}
          />
        ))}

        {filteredJobs.length === 0 ? (
          <div style={{ textAlign: "center", padding: "48px 16px", color: "#6b7280" }}>
            <p style={{ fontSize: "16px", margin: 0 }}>{emptyMessage}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
