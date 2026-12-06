import { RoutineApp } from "@/components/app/routine-app";

export default async function AppPage({ searchParams }: PageProps<"/app">) {
  const { view, demo } = await searchParams;
  return <RoutineApp key={demo === "1" ? "demo" : "personal"} demo={demo === "1"} initialView={view === "settings" ? "settings" : "today"} />;
}
