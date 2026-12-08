import type { Metadata } from "next";
import { Ask } from "../../components/Ask";
import { PageTransition } from "../../components/PageTransition";

export const metadata: Metadata = {
  title: "Zeptat se · Studentský kompas",
  description: "Dotaz na koleje, nájmy a koupi bytu v pěti městech. Odpověď vychází z čísel na tomhle webu.",
};

export default function Page() {
  return (
    <PageTransition>
      <Ask />
    </PageTransition>
  );
}
