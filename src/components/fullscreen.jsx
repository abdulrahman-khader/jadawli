// ملء الشاشة في شاشة الاختبار: يخفي شريط الموقع ويكبّر السؤال والعدّاد والأزرار (الأنماط html.fs في styles.css)
import { useEffect, useReducer } from "react";
import { Button } from "./ui/button.jsx";
import { Icon } from "./app.jsx";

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

export function useFullscreen() {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => {
    subs.add(force);
    return () => {
      subs.delete(force);
      // يبقى بين الطلاب، ويُغلق عند الخروج من شاشة الاختبار
      setTimeout(() => { if (!subs.size && on) { exit(); set(false); } }, 0);
    };
  }, []);
  useEffect(() => { root.classList.toggle("fs", on); return () => root.classList.remove("fs"); });
  return on;
}
export function FullscreenButton() {
  // blur: حتى لا يضغطه مفتاح المسافة أثناء الاختبار
  return <Button variant="outline" size="sm" className="no-print" onClick={(e) => { e.currentTarget.blur(); toggle(); }}>
    <Icon name={on ? "shrink" : "expand"} /> {on ? "تصغير الشاشة" : "ملء الشاشة"}</Button>;
}
