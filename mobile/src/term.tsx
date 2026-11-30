import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollView, Text } from "react-native";
import { markSeen, splitTerms, termOf, useGloss } from "./glossary";
import { Sheet } from "./screens/Social";
import { mono } from "./site";
import { C, F } from "./theme";
import { skipTap } from "./ui";

/* A ROWING WORD, UNDERLINED THE FIRST TIME IT SHOWS (owner, 2026-11-29: "if
 * they click on it once, then we don't highlight it ever again. They can
 * turn it off"). The words and what this phone has seen are glossary.ts.
 *
 * FIRST ON THE PAGE: a page (the read, a sheet) is a GlossScope; the first
 * piece of text on it to draw a word claims it, and the same word further
 * down is plain. Outside a scope nothing is underlined (there is no sheet
 * to open). A tap opens the word's line in a sheet and marks it seen, and
 * from then on it is plain text everywhere. With the switch off nothing is
 * underlined. */

/* A scope keeps which piece of text holds each word, and opens the sheet
 * (one a scope, drawn beside the page, never inside a line of text). */
type Reg = { owner: Map<string, symbol>; open: (id: string) => void };
const ROOT: Reg = { owner: new Map(), open: () => {} };
const Scope = createContext<Reg>(ROOT);

export function GlossScope({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  const reg = useRef<Reg>({ owner: new Map(), open: () => {} }).current;
  reg.open = setOpen;
  return (
    <Scope.Provider value={reg}>
      {children}
      {open ? <TermSheet id={open} onClose={() => setOpen(null)} /> : null}
    </Scope.Provider>
  );
}

/* One claim a piece of text, kept while it is drawn. */
function useClaims() {
  const reg = useContext(Scope);
  const me = useRef(Symbol("gloss")).current;
  useEffect(
    () => () => {
      for (const [k, v] of reg.owner) if (v === me) reg.owner.delete(k);
    },
    [reg, me],
  );
  return (id: string) => {
    if (reg === ROOT) return false;
    const o = reg.owner.get(id);
    if (o === undefined) {
      reg.owner.set(id, me);
      return true;
    }
    return o === me;
  };
}

/* The underlined word itself, and its sheet. */
function Word({ id, children }: { id: string; children: string }) {
  const reg = useContext(Scope);
  return (
    <Text
      accessibilityRole="link"
      accessibilityHint="What this word means"
      suppressHighlighting
      /* On a card that turns, the word's press is its own (ui.tsx). */
      onPressIn={skipTap}
      onPress={() => {
        reg.open(id);
        markSeen(id);
      }}
      style={{ textDecorationLine: "underline", textDecorationStyle: "dotted", textDecorationColor: C.accent }}
    >
      {children}
    </Text>
  );
}

/* One known word: `id` from glossary.ts, the text as it reads. */
export function Term({ id, children }: { id: string; children: string }) {
  const g = useGloss();
  const claim = useClaims();
  const show = g.on && !g.seen.includes(id) && claim(id);
  return show ? <Word id={id}>{children}</Word> : <>{children}</>;
}

/* A sentence with its known words found for it: the first of each, unseen,
 * underlined. Laid inside a Text, as a string would be. */
export function Glossed({ text }: { text: string }) {
  const g = useGloss();
  const claim = useClaims();
  if (!g.on) return <>{text}</>;
  const done = new Set<string>();
  return (
    <>
      {splitTerms(text).map((p, i) => {
        if (!p.id || g.seen.includes(p.id) || done.has(p.id) || !claim(p.id)) return p.text;
        done.add(p.id);
        return (
          <Word key={i} id={p.id}>
            {p.text}
          </Word>
        );
      })}
    </>
  );
}

/* THE WORD'S LINE: its name big and what it is. */
export function TermSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const t = termOf(id);
  if (!t) return null;
  return (
    <Sheet title="Glossary" right="Rowing words" onClose={onClose}>
      <ScrollView style={{ maxHeight: 420 }}>
        <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: C.ink, marginTop: 12 }}>{t.word}</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 17, lineHeight: 25, color: C.soft, marginTop: 10 }}>{t.say}</Text>
        <Text style={[mono(10, false, C.gray, 0.1), { marginTop: 18 }]}>Every word: Settings, Glossary</Text>
      </ScrollView>
    </Sheet>
  );
}

/* A COPY OF A FACE (the ends of a card's strip, Field.tsx Flip and
 * Pages.tsx, that slide in on the wrap-round): it claims no word, so the
 * face itself is the one underlined. */
export function GlossMute({ children }: { children: ReactNode }) {
  return <Scope.Provider value={ROOT}>{children}</Scope.Provider>;
}
