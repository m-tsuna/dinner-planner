import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { SettingsView } from "./settings-view";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <SettingsView />
    </Suspense>
  );
}
