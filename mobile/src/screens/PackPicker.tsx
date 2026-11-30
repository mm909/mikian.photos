import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { mono } from "../site";
import { POST_ROW_PACK, deck, rankStickers, sharePostRowPack, stickerUri, type Sticker } from "../stickers";
import { C, isDark } from "../theme";
import { Btn, useLoad } from "../ui";

/* WHICH ONES THE PACK TAKES (owner, 2026-11-30: "when I go to download this
 * pack, I think give me a section here where I can select which ones it's
 * going to take, and that those are just the default"). Every shareable of
 * the row, a tick on each; the pack's three (stickers.ts POST_ROW_PACK) are
 * ticked to begin with, first in the grid. A tap ticks or unticks; the
 * button takes only the ticked, the pack's own first, in the order shown.
 * Nothing is kept: the next pack opens on the three again. */
export function PackPicker({ rowId, rowerNumber, tall, onDone }: { rowId: string; rowerNumber?: number; /* The grid's most height, in a sheet; none grows with the page. */ tall?: number; onDone?: () => void }) {
  const { data, error, reload } = useLoad<Sticker[]>(
    () =>
      deck(rowId).then(async (d) => {
        const by = new Map(d.cards.map((c) => [c.id, c]));
        const order = await rankStickers(d.cards.map((c) => c.id));
        const rest = order.filter((id) => !POST_ROW_PACK.includes(id));
        return [...POST_ROW_PACK, ...rest].map((id) => by.get(id)).filter((c): c is Sticker => !!c);
      }),
    [rowId],
  );
  const [on, setOn] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (data && !on) setOn(new Set(data.filter((c) => POST_ROW_PACK.includes(c.id)).map((c) => c.id)));
  }, [data, on]);
  const [w, setW] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const GAP = 8;
  const tile = w > 0 ? Math.floor((w - 3 * GAP) / 4) : 0;
  const picked = data && on ? data.filter((c) => on.has(c.id)).map((c) => c.id) : [];
  const go = async () => {
    if (!picked.length || busy) return;
    setBusy(true);
    setNote("");
    try {
      const n = await sharePostRowPack(rowId, rowerNumber, picked);
      if (n === picked.length && onDone) return onDone();
      setNote(`${n} of ${picked.length} saved.`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "That did not work.");
    }
    setBusy(false);
  };
  const grid = (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
      {tile > 0 && data && on
        ? data.map((c) => {
            const ticked = on.has(c.id);
            return (
              <Pressable
                key={c.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: ticked }}
                accessibilityLabel={c.label}
                disabled={busy}
                onPress={() =>
                  setOn((o) => {
                    const next = new Set(o);
                    if (!next.delete(c.id)) next.add(c.id);
                    return next;
                  })
                }
              >
                <View style={{ width: tile, height: tile, borderRadius: 10, borderCurve: "continuous", overflow: "hidden", backgroundColor: isDark() ? "transparent" : "#000", borderWidth: 2, borderColor: ticked ? C.accent : isDark() ? C.line : "transparent", alignItems: "center", justifyContent: "center", padding: 5 }}>
                  <View style={{ width: "100%", height: "100%", opacity: ticked ? 1 : 0.4 }}>
                    <Thumb id={c.id} rowId={rowId} />
                  </View>
                  <View style={{ position: "absolute", top: 4, right: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: ticked ? C.accent : "rgba(0,0,0,0.5)", borderWidth: ticked ? 0 : 1.5, borderColor: "#fff", alignItems: "center", justifyContent: "center" }}>
                    {ticked ? (
                      <Svg width={12} height={12} viewBox="0 0 12 12">
                        <Path d="M2.5 6.3 L5 8.7 L9.5 3.5" stroke="#fff" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </Svg>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          })
        : null}
    </View>
  );
  return (
    <View onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width))}>
      {!data ? (
        <Pressable accessibilityRole="button" disabled={!error} onPress={() => reload()} style={{ height: 90, alignItems: "center", justifyContent: "center" }}>
          {error ? <Text style={[mono(10, false, C.gray, 0.1), { textAlign: "center", lineHeight: 16 }]}>{`${error}\nTap to try again`}</Text> : <ActivityIndicator color={C.gray} />}
        </Pressable>
      ) : tall ? (
        <ScrollView style={{ maxHeight: tall }} showsVerticalScrollIndicator={false}>
          {grid}
        </ScrollView>
      ) : (
        grid
      )}
      <Btn label={busy ? "Drawing" : picked.length ? `Download ${picked.length}` : "Pick one"} disabled={busy || !picked.length} onPress={go} style={{ marginTop: 14 }} />
      {note ? <Text style={[mono(10, false, C.gray, 0.06), { marginTop: 10, textAlign: "center" }]}>{note}</Text> : null}
    </View>
  );
}

function Thumb({ id, rowId }: { id: string; rowId: string }) {
  const [uri, setUri] = useState("");
  useEffect(() => {
    let live = true;
    stickerUri(id, rowId)
      .then((u) => live && setUri(u))
      .catch(() => null);
    return () => {
      live = false;
    };
  }, [id, rowId]);
  return uri ? <Image source={{ uri }} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: "100%", height: "100%" }} /> : null;
}
