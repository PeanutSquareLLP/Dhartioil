import { AdminBackLink } from "@/components/admin-back-link";
import { JobPostForm } from "@/modules/job-post/job-post-form";

export default function NewJobPostPage() {
  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/job-posts" label="Back to Job Posts" />
        <h1 className="text-2xl font-semibold tracking-tight">New job post</h1>
        <p className="text-sm text-muted-foreground">Add an open role for the careers page.</p>
      </div>
      <JobPostForm />
    </div>
  );
}
