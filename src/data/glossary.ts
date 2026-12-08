export const GLOSSARY = {
  kolej: {
    title: "Kolej",
    body: "Lůžko ve dvoulůžkovém pokoji při plném obsazení. Město je medián škol, škola má vlastní koleje a typy pokojů.",
  },
  spolubydleni: {
    title: "Spolubydlení",
    body: "Podíl na velkém bytě. Medián Sreality za 2. čtvrtletí 2026, bez energií. Není to ceník jednoho inzerátu pokoje.",
  },
  garsonka: {
    title: "1+kk",
    body: "Nabídkové nájemné modelového bytu 30 m² podle UlovDomov, 3. čtvrtletí 2026, bez energií a služeb.",
  },
  splatka: {
    title: "Splátka",
    body: "Měsíční anuita úvěru na byt dopočtený z ceny za m² krát 38 m². Není to nabídka hypotéky.",
  },
  akontace: {
    title: "Akontace",
    body: "Hotovost na začátku koupě. 20 % je běžný podíl, 10 % je limit pro žadatele do 36 let. Není to vratná kauce.",
  },
  ltv: {
    title: "LTV",
    body: "Podíl úvěru na ceně bytu. Do 80 % je sazba nižší, nad 80 % vyšší.",
  },
  fixace: {
    title: "Fixace",
    body: "Doba, po kterou platí nabídková sazba. Do anuity jde pětiletá fixace z Hypoindexu, listopad 2026. Splatnost úvěru je 30 let.",
  },
  kauce: {
    title: "Kauce",
    body: "Jistina, která se má vrátit. U pokoje je v modelu 1× podíl, u 1+kk 2× nájem. Zákon dovoluje až 3×. Kolejní kauce se mezi školami nemíchá.",
  },
  median: {
    title: "Medián",
    body: "Prostřední hodnota, ne průměr. Škola s počtem lůžek váží lůžky, škola jen s řádky ceníku bere prostřední řádek.",
  },
} as const;

export type GlossaryId = keyof typeof GLOSSARY;
