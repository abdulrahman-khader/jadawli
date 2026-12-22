// ملء الشاشة: زر في الشريط العلوي لكل الصفحات. وفي شاشة الاختبار يخفي شريط الموقع ويكبّر السؤال (الأنماط html.fs في styles.css)
import { useEffect, useReducer } from "react";
import { Button } from "./ui/button.jsx";
import { Maximize, Minimize } from "lucide-react";

const root = document.documentElement;
const current = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const enter = root.requestFullscreen || root.webkitRequestFullscreen;
const exit = () => { if (current()) Promise.resolve((document.exitFullscreen || document.webkitExitFullscreen).call(document)).catch(() => {}); };
// الأجهزة التي لا تدعمه (الآيفون): نكبّر داخل الصفحة فقط
let on = false;
const subs = new Set();
const set = (v) => { on = v; subs.forEach((f) => f()); };
["fullscreenchange", "webkitfullscreenchange"].forEach((e) => document.addEventListener(e, () => set(!!current())));

async function toggle() {
  if (on) { exit(); set(false); return; }
  set(true);
  try { await enter?.call(root); } catch { /* رفض المتصفح: يبقى التكبير داخل الصفحة */ }
}

const useOn = () => {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => { subs.add(force); return () => { subs.delete(force); }; }, []);
  return on;
};
// شاشة الاختبار: إذا كان ملء الشاشة شغّالاً نخفي شريط الموقع ونكبّر السؤال
export function useRunFullscreen() {
  useOn();
  useEffect(() => { root.classList.toggle("fs", on); return () => root.classList.remove("fs"); });
  // التكبير داخل الصفحة فقط (بدون ملء شاشة حقيقي) ينتهي بالخروج من الاختبار، ويبقى بين الطلاب
  useEffect(() => () => { setTimeout(() => { if (on && !current() && !location.hash.startsWith("#/run/")) set(false); }, 0); }, []);
}
// زر الشريط العلوي في كل صفحات الموقع (لا يظهر إذا كان الجهاز لا يدعمه)
export function FullscreenIcon() {
  useOn();
  if (!enter) return null;
  const label = on ? "تصغير الشاشة" : "ملء الشاشة"; const I = on ? Minimize : Maximize;
  return <Button variant="ghost" size="icon" className="text-white hover:bg-white/15 hover:text-white" aria-label={label} title={label}
    onClick={(e) => { e.currentTarget.blur(); toggle(); }}><I className="size-5" /></Button>;
}
export function FullscreenButton() {
  // blur: حتى لا يضغطه مفتاح المسافة أثناء الاختبار
  return <Button variant="outline" size="sm" className="no-print" onClick={(e) => { e.currentTarget.blur(); toggle(); }}>
    {on ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />} {on ? "تصغير الشاشة" : "ملء الشاشة"}</Button>;
}
