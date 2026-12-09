/**
 * Core type definitions for @peanutsquare/plugin-job-desk
 */

export interface CareerJob {
  id: string;
  title: string;
  department: string;
  location: string;
  type: string;
  experience: string;
  description: string;
  requirements: string[];
}

export interface CareerApplicationsFilter {
  city?: string;
  role?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface CareerApplicationRow {
  id: string;
  createdAt: Date;
  jobId: string;
  jobTitle: string;
  name: string;
  email: string;
  phone: string;
  currentCity: string;
  resumeUrl?: string | null;
  cvUrl?: string | null;
  message?: string | null;
}

export interface ApplicationSubmissionResult {
  success: boolean;
  error?: string;
  submissionId?: string;
}

export type JobApplySubmitHandler = (
  formData: FormData,
) => Promise<ApplicationSubmissionResult>;
