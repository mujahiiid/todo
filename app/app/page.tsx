import { RoutineApp } from "@/components/app/routine-app";

export default async function AppPage({ searchParams }: PageProps<"/app">) {
  const { view } = await searchParams;
  return <RoutineApp initialView={view === "settings" ? "settings" : "today"} />;
}
