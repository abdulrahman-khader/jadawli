// عند الانتقال لطالب آخر بالسهم نبقى في نفس القسم من الصفحة (مثل «خريطة الإتقان» أو «الأخطاء»)
// طول الصفحة يختلف من طالب لآخر، فنحفظ عنوان القسم والمسافة منه، لا رقم التمرير فقط
let pending = null, last = null; // last: آخر مكان مطلوب، حتى لا يضيع إذا مررنا بطالب ليس عنده هذا القسم
const headTop = () => document.querySelector("header")?.getBoundingClientRect().bottom || 0;
function heads() {
  const seen = {};
  return [...document.querySelectorAll("main h2")].filter((h) => !h.closest(".measure")).map((h) => {
    const t = h.textContent.replace(/[0-9٠-٩]+/g, "#"); seen[t] = (seen[t] || 0) + 1;
    return { id: t + "|" + seen[t], top: h.getBoundingClientRect().top };
  });
}
export function savePlace() {
  if (last && Math.abs(window.scrollY - last.at) < 2) { pending = last.place; return; } // لم يحرّك الصفحة منذ آخر انتقال
  // القسم الحالي: آخر عنوان وصل إلى الثلث الأعلى من الشاشة
  const base = headTop(), hs = heads().filter((h) => h.top <= base + (window.innerHeight - base) / 3); const h = hs[hs.length - 1];
  pending = { y: window.scrollY, id: window.scrollY > 0 ? h?.id : null, off: h ? h.top - base : 0 };
}
function apply(p) {
  let y = p.y;
  if (p.id) {
    const hs = heads(), i = hs.findIndex((h) => h.id === p.id);
    if (i >= 0) {
      const room = hs[i + 1] ? hs[i + 1].top - hs[i].top - 60 : Infinity; // القسم أقصر عند هذا الطالب: لا نتجاوزه
      y = window.scrollY + hs[i].top - headTop() - Math.max(p.off, -Math.max(0, room));
    }
  }
  window.scrollTo(0, Math.max(0, y)); last = { place: p, at: window.scrollY };
}
// تُستدعى بعد رسم الصفحة الجديدة
export function restorePlace() {
  const p = pending; pending = null;
  if (!p) { last = null; window.scrollTo(0, 0); return; }
  apply(p); requestAnimationFrame(() => apply(p)); // مرة ثانية بعد توزيع أوراق العمل على الصفحات
}
