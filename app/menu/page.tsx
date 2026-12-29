import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { MenuView } from "./menu-view";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <MenuView />
    </Suspense>
  );
}
