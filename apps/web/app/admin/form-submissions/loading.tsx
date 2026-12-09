export default function FormSubmissionsLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-56 rounded-md bg-muted" />
        <div className="h-4 w-72 rounded-md bg-muted" />
      </div>
      <div className="h-10 rounded-md bg-muted" />
      <div className="h-96 rounded-xl bg-muted" />
    </div>
  );
}
