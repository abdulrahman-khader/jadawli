// التنقل بين الطلاب بالسهم: زرّان في الصفحة، وسهما الكيبورد (اليسار = التالي، لأن الصفحة من اليمين لليسار)
import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "./ui/button.jsx";
import { n } from "../lib/util.js";

export function StudentNav({ list, id, onGo }) {
  const i = list.findIndex((s) => s.id === id); const prev = list[i - 1], next = i < 0 ? null : list[i + 1];
  const move = useRef(null); move.current = (s) => { if (s) onGo(s.id); };
  const at = useRef({}); at.current = { prev, next };
  useEffect(() => {
    const key = (e) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (e.target.closest?.("input,textarea,select,[contenteditable],[role=radio],[role=tab],[role=dialog],[role=alertdialog]")) return;
      if (e.key === "ArrowLeft") move.current(at.current.next); else if (e.key === "ArrowRight") move.current(at.current.prev);
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, []);
  if (i < 0 || list.length < 2) return null;
  return (
    <nav className="flex items-center gap-2" aria-label="التنقل بين الطلاب">
      <Button variant="outline" size="lg" className="min-w-0 flex-1 justify-start" disabled={!prev} onClick={() => onGo(prev.id)} aria-label={prev ? `الطالب السابق: ${prev.name}` : "لا يوجد طالب سابق"}>
        <ArrowRight aria-hidden="true" /><span className="truncate">{prev?.name || "أول طالب"}</span></Button>
      <span className="shrink-0 px-1 text-sm text-muted-foreground">{n(i + 1)} من {n(list.length)}</span>
      <Button variant="outline" size="lg" className="min-w-0 flex-1 justify-end" disabled={!next} onClick={() => onGo(next.id)} aria-label={next ? `الطالب التالي: ${next.name}` : "لا يوجد طالب تالٍ"}>
        <span className="truncate">{next?.name || "آخر طالب"}</span><ArrowLeft aria-hidden="true" /></Button>
    </nav>
  );
}
