import { createFileRoute } from "@tanstack/react-router";
import { ShmupApp } from "@/components/game/ShmupApp";

export const Route = createFileRoute("/")({
  ssr: false,
  component: Home,
});

function Home() {
  return <ShmupApp />;
}
