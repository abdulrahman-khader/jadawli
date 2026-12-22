// التنقل بين الطلاب بالسهم: زرّان في الصفحة، وسهما الكيبورد (اليسار = التالي، لأن الصفحة من اليمين لليسار)
import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "./ui/button.jsx";
import { savePlace } from "../lib/keep-place.js";
import { cn } from "../lib/utils.js";
import { n } from "../lib/util.js";

const WHITE = "bg-white/14 text-white hover:bg-white/24 hover:text-white";
// يُوضع داخل الشريط العلوي الثابت، فيبقى ظاهراً في أي مكان من الصفحة
// what: «طالب» أو «اختبار». plain: داخل الصفحة لا في الشريط. keys=false: بدون سهمي الكيبورد
export function StudentNav({ list, id, onGo: goTo, disabled, what = "طالب", plain, keys = true }) {
  const onGo = (sid) => { if (disabled) return; savePlace(); goTo(sid); };
  const i = list.findIndex((s) => s.id === id); const prev = list[i - 1], next = i < 0 ? null : list[i + 1];
  const move = useRef(null); move.current = (s) => { if (s) onGo(s.id); };
  const at = useRef({}); at.current = { prev, next, keys };
  useEffect(() => {
    const key = (e) => {
      if (!at.current.keys || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (e.target.closest?.("input,textarea,select,[contenteditable],[role=radio],[role=tab],[role=dialog],[role=alertdialog]")) return;
      if (e.key === "ArrowLeft") move.current(at.current.next); else if (e.key === "ArrowRight") move.current(at.current.prev);
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, []);
  if (i < 0 || list.length < 2) return null;
  return (
    <nav className={plain ? "flex w-full items-center gap-2" : "mx-auto flex max-w-4xl items-center gap-2 px-4 pb-2.5"} aria-label={what === "طالب" ? "التنقل بين الطلاب" : "التنقل بين الاختبارات"}>
      <Button variant={plain ? "outline" : "ghost"} size={plain ? "lg" : "sm"} className={cn("min-w-0 flex-1 justify-start", !plain && WHITE)} disabled={disabled || !prev} onClick={() => onGo(prev.id)} aria-label={prev ? `ال${what} السابق: ${prev.name}` : `لا يوجد ${what} سابق`}>
        <ArrowRight aria-hidden="true" /><span className="truncate">{prev?.name || `أول ${what}`}</span></Button>
      <span className={cn("shrink-0 px-1 text-sm", plain ? "text-muted-foreground" : "text-white/80")}>{n(i + 1)} من {n(list.length)}</span>
      <Button variant={plain ? "outline" : "ghost"} size={plain ? "lg" : "sm"} className={cn("min-w-0 flex-1 justify-end", !plain && WHITE)} disabled={disabled || !next} onClick={() => onGo(next.id)} aria-label={next ? `ال${what} التالي: ${next.name}` : `لا يوجد ${what} تالٍ`}>
        <span className="truncate">{next?.name || `آخر ${what}`}</span><ArrowLeft aria-hidden="true" /></Button>
    </nav>
  );
}
