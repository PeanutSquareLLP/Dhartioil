export const JOB_DESK_STYLES = `
.ps-job-desk {
  font-family: inherit;
  color: #1a1a1a;
  box-sizing: border-box;
}

.ps-job-desk * {
  box-sizing: border-box;
}

.ps-job-card {
  background: #ffffff;
  border: 1px solid #e8e8e8;
  border-radius: 16px;
  padding: 24px;
  transition: all 0.25s ease;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

@media (min-width: 768px) {
  .ps-job-card {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 32px;
  }
}

.ps-job-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 30px rgba(0, 114, 188, 0.08);
  border-color: #0072bc;
}

.ps-badge {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 12px;
  border-radius: 9999px;
  background: rgba(0, 114, 188, 0.08);
  color: #0072bc;
}

.ps-meta-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #64748b;
}

.ps-apply-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 24px;
  border-radius: 9999px;
  background: #0072bc;
  color: #ffffff;
  font-weight: 600;
  font-size: 14px;
  text-decoration: none;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
}

.ps-apply-btn:hover {
  background: #005a96;
  color: #ffffff;
}

.ps-apply-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.ps-form-input, .ps-form-textarea, .ps-form-select {
  width: 100%;
  padding: 12px 16px;
  border-radius: 8px;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #111827;
  font-size: 14px;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.ps-form-input:focus, .ps-form-textarea:focus {
  border-color: #0072bc;
  box-shadow: 0 0 0 3px rgba(0, 114, 188, 0.15);
}

.ps-file-dropzone {
  border: 2px dashed #d1d5db;
  border-radius: 12px;
  padding: 24px;
  text-align: center;
  background: #f9fafb;
  cursor: pointer;
  transition: all 0.2s ease;
}

.ps-file-dropzone:hover {
  border-color: #0072bc;
  background: #f0f7ff;
}

.ps-alert-error {
  padding: 12px 16px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
  border-radius: 8px;
  font-size: 14px;
}

.ps-job-description p {
  margin: 0 0 12px;
}

.ps-job-description p:last-child {
  margin-bottom: 0;
}

.ps-job-description ul,
.ps-job-description ol {
  margin: 0 0 12px;
  padding-left: 1.25rem;
}

.ps-job-description ul {
  list-style: disc;
}

.ps-job-description ol {
  list-style: decimal;
}

.ps-alert-success {
  padding: 24px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #166534;
  border-radius: 12px;
  text-align: center;
}
`;
