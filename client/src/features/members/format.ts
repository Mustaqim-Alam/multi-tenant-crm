export function fullName(p: { firstName: string; lastName: string | null }) {
  return [p.firstName, p.lastName].filter(Boolean).join(" ");
}

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });

export function formatDate(iso: string) {
  return dateFormat.format(new Date(iso));
}
