import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { DinnerView } from "./dinner-view";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <DinnerView />
    </Suspense>
  );
}
