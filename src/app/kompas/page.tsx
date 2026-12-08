import { Suspense } from "react";
import { PageTransition } from "../../components/PageTransition";
import { Tool } from "../../components/Tool";
import { loadFlatPrices } from "../../lib/csuPrices";

export default async function Page() {
  const prices = await loadFlatPrices();
  return (
    <PageTransition>
      <Suspense>
        <Tool perM2={prices.perM2} origin={prices.origin} />
      </Suspense>
    </PageTransition>
  );
}
