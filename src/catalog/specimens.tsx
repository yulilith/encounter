/* Type specimens and pieces of the garden, set in live type and drawn in code (they used to be pictures exported from
   Figma). A face that isn't on this computer is shown in a stand-in, greyed, and says so. */
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

const READING = "I propose encounter as a new verb. It comes from the Latin in- and contra, “facing”: to meet something that is not you, and that meets you back. Unlike search, it does not start from a known target. Unlike a feed, it is not delivered. You move toward it, and you choose the direction.";
const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", LOWER = "abcdefghijklmnopqrstuvwxyz", FIGURES = "0123456789 .,:;!?“”‘’()&@→";

/* Whether a face can be drawn here: text set in it measures differently from the same text in each fallback. */
const measure = (font: string) => { const c = document.createElement("canvas").getContext("2d")!; c.font = font; return c.measureText("encounter Encounter 0123 wxyz").width; };
function useHas(family: string, weight = 400, italic = false) {
  const [has, setHas] = useState(true);
  useEffect(() => {
    let live = true;
    const style = `${italic ? "italic " : ""}${weight} 40px`;
    document.fonts.load(`${style} "${family}"`).catch(() => {}).then(() => {
      if (!live) return;
      setHas(["monospace", "serif", "sans-serif"].some(f => measure(`${style} "${family}", ${f}`) !== measure(`${style} ${f}`)));
    });
    return () => { live = false; };
  }, [family, weight, italic]);
  return has;
}

type Face = { family: string; weight?: number; italic?: boolean; spacing?: string; upper?: boolean };
function Set({ face, size, children, className = "" }: { face: Face; size?: string; children: ReactNode; className?: string }) {
  const has = useHas(face.family, face.weight, face.italic);
  const style: CSSProperties = { fontFamily: `"${face.family}", var(--sans)`, fontWeight: face.weight ?? 400, fontStyle: face.italic ? "italic" : "normal", letterSpacing: face.spacing, textTransform: face.upper ? "uppercase" : undefined, fontSize: size };
  return <span className={"set " + className + (has ? "" : " missing")} style={style} title={has ? undefined : `${face.family} isn’t on this computer: shown in a stand-in`}>{children}</span>;
}
const Missing = ({ face }: { face: Face }) => useHas(face.family, face.weight, face.italic) ? null : <p className="sp-missing">{face.family} isn’t on this computer, so it is shown here in a stand-in.</p>;

/* Pieces of the garden, in its own type and ink. */
export const Pill = ({ children, on = true }: { children: ReactNode; on?: boolean }) => <span className={"g-pill" + (on ? " on" : "")}>{children}</span>;
export const Bar = ({ children, plain }: { children: ReactNode; plain?: boolean }) => <span className={"g-bar" + (plain ? " plain" : "")}>{children}</span>;
const Blob = ({ color }: { color: string }) => <span className="g-blob" style={{ background: color }} />;

type Spec = { face: Face; meta: string[]; styles: { label: string; face: Face }[]; garden?: ReactNode; gardenLabel?: string; reading?: boolean };
const AUJ: Face = { family: "Aujournuit" }, KRIK: Face = { family: "Krikikrak" };
const OVER: Face = { family: "Overprint TM" }, MORI: Face = { family: "PP Mori" }, MONO: Face = { family: "Test Söhne Mono", spacing: "-.03em" };

export const SPECIMENS: Record<string, Spec | "overview"> = {
  "Four typefaces considered": "overview",
  "Typeface: Aujournuit": {
    face: AUJ, reading: true, meta: ["Aujournuit", "Collletttivo", "2023", "Licence: SIL Open Font License 1.1", "5 styles: Regular, Airy, Condensed, Densed and Wide. Only Regular is in this build."],
    styles: [{ label: "Regular", face: AUJ }],
  },
  "Typeface: Krikikrak": {
    face: KRIK, reading: true, meta: ["Krikikrak", "Jenny du Carrois", "bBox Type, 2018", "Licence: OFL 1.1 text is in the download; the font file itself points to the bBox Type EULA", "24 styles in four sets (plain, Pen, Quill, Tape). Three are in this build."],
    styles: [{ label: "Light", face: { family: "Krikikrak", weight: 300 } }, { label: "Regular", face: KRIK }, { label: "Tape Light", face: { family: "Krikikrak Tape", weight: 300 } }],
  },
  "Typeface: Overprint": {
    face: OVER, meta: ["Overprint", "One weight. The maker is not named in the font file."],
    styles: [{ label: "Regular", face: OVER }, { label: "Capitals", face: { ...OVER, upper: true } }],
    gardenLabel: "In the garden",
    garden: (<>
      <p className="sp-row"><Pill>encounter</Pill><Pill>windows</Pill><Pill>my plant</Pill></p>
      <p className="sp-row" style={{ "--bar": "#c2188f", "--on-bar": "#fff7a8" } as CSSProperties}><Bar>Theo</Bar><Bar>Bar-tailed godwit</Bar></p>
      <p className="sp-quote" style={{ "--bar": "#c2188f", "--on-bar": "#fff7a8" } as CSSProperties}><Bar plain>“Bar-tailed godwits fly from Alaska to New Zealand without stopping.”</Bar></p>
    </>),
  },
  "Typeface: PP Mori": {
    face: MORI, meta: ["PP Mori", "Caio Kondo and Mathieu Desjardins. Pangram Pangram Foundry. Free for personal use."],
    styles: ([["Extralight", 200, false], ["Regular", 400, false], ["Semibold", 600, false], ["Black", 800, false],
      ["Extralight Italic", 200, true], ["Italic", 400, true], ["Semibold Italic", 600, true], ["Black Italic", 800, true]] as const)
      .map(([label, weight, italic]) => ({ label, face: { family: "PP Mori", weight, italic } })),
    gardenLabel: "In the garden",
    garden: (<>
      <Set face={{ family: "PP Mori", weight: 600, spacing: "-.02em" }} className="sp-name">Theo</Set>
      <p className="sp-cap">Semibold at 34 to 52 px, letter-spacing −2%. Only on the large name on a plant’s own page.</p>
    </>),
  },
  "Typeface: Söhne Mono": {
    face: MONO, meta: ["Söhne Mono", "Kris Sowersby. Klim Type Foundry. The installed copy is Klim’s test version."],
    styles: [["Extraleicht", 200], ["Leicht", 300], ["Buch", 400], ["Kräftig", 500], ["Halbfett", 600], ["Dreiviertelfett", 700], ["Fett", 800], ["Extrafett", 900]].map(([label, w]) => ({ label: label as string, face: { ...MONO, weight: w as number } })),
    gardenLabel: "In the garden, Buch at −3%",
    garden: (<>
      <p className="sp-lines"><Set face={MONO}>interfaces, shorebirds and notes</Set><Set face={MONO}>kept 3 days ago</Set><Set face={MONO}>Spaced Repetition for Efficient Learning ↗</Set></p>
      <p className="sp-cap"><Set face={MONO}>everyone’s plants, yours among them: one for every page kept. sit on a bench to look round.</Set></p>
    </>),
  },
};

const FOUR = [
  { name: "Aujournuit", by: "Collletttivo", styles: "5 styles", face: AUJ },
  { name: "Josafronde", by: "Marouchka Payen and Morgane Le Ferec", styles: "1 style", face: { family: "Josafronde" } },
  { name: "Azabache", by: "Ariel Martín Pérez", styles: "1 style", face: { family: "Azabache" } },
  { name: "Krikikrak", by: "Jenny du Carrois", styles: "24 styles", face: KRIK },
];

export function Specimen({ spec }: { spec: Spec | "overview" }) {
  if (spec === "overview") return (
    <div className="sp-four">
      {FOUR.map(f => (
        <div key={f.name} className="sp-four-row">
          <p className="sp-meta"><strong>{f.name}</strong><br />{f.by}<br />{f.styles}</p>
          <div><Set face={f.face} className="sp-four-sample">encounter Encounter</Set><Missing face={f.face} /></div>
        </div>
      ))}
    </div>
  );
  return (
    <div className="specimen">
      <div className="sp-left">
        <Set face={spec.face} className="sp-big">encounter</Set>
        <Missing face={spec.face} />
        <span className="label">Styles</span>
        <div className="sp-styles">
          {spec.styles.map(s => <div key={s.label}><span className="sp-label">{s.label}</span><Set face={s.face} className="sp-style">encounter</Set></div>)}
        </div>
      </div>
      <div className="sp-right">
        <p className="sp-meta">{spec.meta.map((m, i) => <span key={i}>{i === 0 ? <strong>{m}</strong> : m}<br /></span>)}</p>
        <p className="sp-alpha"><Set face={spec.face}>{UPPER}<br />{LOWER}<br />{FIGURES}</Set></p>
        {spec.reading && (<>
          <span className="label">At reading size (20 px)</span>
          <p className="sp-read"><Set face={spec.face} size="20px">{READING}</Set></p>
          <span className="label">Small (13 px)</span>
          <p className="sp-read small"><Set face={spec.face} size="13px">{READING}</Set></p>
        </>)}
        {spec.garden && (<><span className="label">{spec.gardenLabel}</span><div className="sp-garden">{spec.garden}</div></>)}
      </div>
    </div>
  );
}

/* ---------- Pieces of the garden, in the garden's own type and ink ---------- */

/* Each stands in for a picture that only cropped a piece of the garden, keyed by that picture's file. */
export const DEMOS: Record<string, ReactNode> = {
  "img--slide33-1.webp": <div className="demo night"><Pill>encounter</Pill></div>,
  "img--slide33-2.webp": <div className="demo night"><Pill>windows</Pill><Pill on={false}>leaves</Pill><Pill on={false}>map</Pill></div>,
  "img--slide33-3.webp": (
    <div className="demo start" style={{ background: "#dcf24a", color: "#e8478b" }}>
      <Set face={{ family: "PP Mori", weight: 600, spacing: "-.02em" }} className="g-name">Noor</Set>
      <p className="g-lede"><Set face={MONO}>a sample · home kitchens · every thing is real and links to where it is from</Set></p>
      <Pill>on your wall · take down</Pill>
    </div>
  ),
  "img--slide33-4.webp": (
    <div className="demo start" style={{ background: "#ffd9ee", "--bar": "#17714a", "--on-bar": "#fff7ea" } as CSSProperties}>
      <p className="g-twig"><span className="g-dot" /><Bar>Bar-tailed godwit</Bar></p>
      <p className="g-slip"><Bar>Wikipedia</Bar></p>
      <p className="g-slip g-quote"><Bar plain>“Bar-tailed godwits fly from Alaska to New Zealand without stopping, the longest non-stop flight known for a bird.”</Bar></p>
      <p className="g-slip g-buttons"><span className="g-btn">Open the page ↗</span><span className="g-btn">Keep it</span></p>
    </div>
  ),
  "img--slide33-5.webp": (
    <div className="demo night split" style={{ "--bar": "#c6c5cc", "--on-bar": "#131313" } as CSSProperties}>
      {[["Theo", "interfaces, shorebirds and notes", "Spaced Repetition for Efficient Learning ↗"], ["Aiko", "bodhisattvas", "Bodhisattva, probably Padmapani Lokeshvara ↗"]].map(([n, l, k]) => (
        <div key={n} className="g-who"><Bar>{n}</Bar><Set face={MONO}>{l}</Set><Set face={MONO} className="dim">kept 3 days ago</Set><Set face={MONO}>{k}</Set></div>
      ))}
    </div>
  ),
  "img--slide56-2.webp": (
    <div className="demo start" style={{ background: "#ffc4e4" }}>
      <p className="g-twig" style={{ "--bar": "#17714a", "--on-bar": "#fff7ea" } as CSSProperties}><span className="g-dot" /><Bar>How to do great work</Bar></p>
      <div className="g-grafts" style={{ "--bar": "#e8364f", "--on-bar": "#fff7ea" } as CSSProperties}>
        <p><Blob color="#ff8fc8" /><Bar>How to do great work</Bar></p>
        <p><Blob color="#ffb35c" /><Bar>How to do great work</Bar></p>
      </div>
    </div>
  ),
};
