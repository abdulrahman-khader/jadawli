// التنقل بين الطلاب بالسهم: زرّان في الصفحة، وسهما الكيبورد (اليسار = التالي، لأن الصفحة من اليمين لليسار)
import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "./ui/button.jsx";
import { savePlace } from "../lib/keep-place.js";
import { n } from "../lib/util.js";

// يُوضع داخل الشريط العلوي الثابت، فيبقى ظاهراً في أي مكان من الصفحة
export function StudentNav({ list, id, onGo: goTo, disabled }) {
  const onGo = (sid) => { if (disabled) return; savePlace(); goTo(sid); };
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
    <nav className="mx-auto flex max-w-4xl items-center gap-2 px-4 pb-2.5" aria-label="التنقل بين الطلاب">
      <Button variant="ghost" size="sm" className="min-w-0 flex-1 bg-white/14 text-white hover:bg-white/24 hover:text-white justify-start" disabled={disabled || !prev} onClick={() => onGo(prev.id)} aria-label={prev ? `الطالب السابق: ${prev.name}` : "لا يوجد طالب سابق"}>
        <ArrowRight aria-hidden="true" /><span className="truncate">{prev?.name || "أول طالب"}</span></Button>
      <span className="shrink-0 px-1 text-sm text-white/80">{n(i + 1)} من {n(list.length)}</span>
      <Button variant="ghost" size="sm" className="min-w-0 flex-1 bg-white/14 text-white hover:bg-white/24 hover:text-white justify-end" disabled={disabled || !next} onClick={() => onGo(next.id)} aria-label={next ? `الطالب التالي: ${next.name}` : "لا يوجد طالب تالٍ"}>
        <span className="truncate">{next?.name || "آخر طالب"}</span><ArrowLeft aria-hidden="true" /></Button>
    </nav>
  );
}
