import { useEffect, useReducer, useRef, useState } from "react";
import { db, put } from "../lib/store.js";
import { go } from "../lib/router.js";
import { n, pct, secs, opName, toast, isAr, testScope } from "../lib/util.js";
import { testStudents, makeQuestions, sc, qText, qAns } from "../lib/stats.js";
import { Shell, Avatar, Icon, Empty, ConfirmButton } from "../components/app.jsx";
import { Button } from "../components/ui/button.jsx";
import { Badge } from "../components/ui/badge.jsx";
import { useRemoteHost } from "../lib/remote.js";
import { useRunFullscreen, FullscreenButton } from "../components/fullscreen.jsx";
import { StudentNav } from "../components/student-nav.jsx";
import { RemoteButton, RemoteQr, studentList } from "../components/remote-qr.jsx";

const CIRC = 2 * Math.PI * 52;
const REVEAL_MS = 1500;

export default function Run({ r }) {
  const t = db.data.tests[r.id]; const s = db.data.students[r.id2];
  const R = useRef(null);
  if (!R.current && t) R.current = { phase: "ready", qs: makeQuestions(t), i: 0, paused: false, reveal: false, qStart: 0, pausedAt: 0, left: t.seconds * 1000, tok: 0 };
  const [, force] = useReducer((x) => x + 1, 0);
  useRunFullscreen();
  // بدون وقت (seconds = ٠): لا عدّاد ولا «انتهى الوقت»، والزمن الكلي لا نهائي
  const run = R.current; const timed = t?.seconds !== 0; const total = timed ? (t?.seconds || 10) * 1000 : Infinity;

  const begin = () => { run.qStart = performance.now(); run.left = total; run.remain = total; run.seg = (run.seg || 0) + 1; run.paused = false; run.reveal = false; force(); };
  const finish = () => { t.results = t.results || {}; t.results[s.id] = { status: "done", items: run.qs, at: Date.now() }; put("tests", t); run.phase = "done"; force(); window.scrollTo(0, 0); };
  const next = () => { if (!run.reveal) return; run.reveal = false; run.i++; if (run.i >= run.qs.length) finish(); else begin(); };
  const mark = (ok, timeout) => {
    if (run.phase !== "q" || run.reveal || run.paused) return;
    const q = run.qs[run.i]; q.ok = !!ok; q.to = !!timeout; q.ms = Math.round(Math.min(total, performance.now() - run.qStart));
    run.left = Math.max(0, total - q.ms); run.reveal = true; force();
    const tok = ++run.tok; setTimeout(() => { if (R.current === run && run.reveal && run.tok === tok) next(); }, REVEAL_MS);
  };
  const togglePause = () => {
    if (run.reveal) return;
    if (run.paused) { run.qStart += performance.now() - run.pausedAt; run.paused = false; run.remain = total - (performance.now() - run.qStart); run.seg = (run.seg || 0) + 1; } else { run.paused = true; run.pausedAt = performance.now(); }
    force();
  };
  // المؤقت
  const fns = useRef({}); fns.current = { mark, next };
  useEffect(() => {
    const id = setInterval(() => {
      if (!timed || !run || run.phase !== "q" || run.paused || run.reveal) return;
      run.left = Math.max(0, total - (performance.now() - run.qStart));
      if (run.left <= 0) fns.current.mark(false, true); else force();
    }, 100);
    const key = (e) => {
      if (!run || run.phase !== "q") return;
      if (run.reveal) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fns.current.next(); } return; }
      if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); fns.current.mark(true, false); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); fns.current.mark(false, false); }
    };
    window.addEventListener("keydown", key);
    return () => { clearInterval(id); window.removeEventListener("keydown", key); if (run) run.tok++; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // تحكم الجوال
  const [qrOpen, setQrOpen] = useState(false);
  const nextStud = () => (t ? testStudents(t).find((z) => !t.results?.[z.id] && z.id !== s?.id) : null);
  const goNext = () => { const nx = nextStud(); if (nx) go("run", t.id, null, nx.id, { replace: true }); else go("test", t.id); };
  const onCmd = (c, d = {}) => {
    if (c === "hello") { setQrOpen(false); toast("تم ربط الجوال ✓"); return; }
    if (d.who && d.who !== s.id) return; // أمر متأخر وصل بعد الانتقال لطالب آخر
    if (c === "pick") { if (run.phase !== "q" && d.sid && d.sid !== s.id && db.data.students[d.sid]) go("run", t.id, null, d.sid, { replace: true }); return; }
    // تعديل الدرجة من الجوال: قلب علامة سؤال أُجيب عنه (أثناء الاختبار أو بعد انتهائه)
    if (c === "flip") {
      const j = d.j;
      if (run.phase === "q" && j >= 0 && j < answered()) { run.qs[j].ok = !run.qs[j].ok; force(); }
      else if (run.phase === "done") { const rr = t.results?.[s.id]; const q = rr?.items?.[j]; if (q) { q.ok = !q.ok; rr.edited = true; put("tests", t); force(); } }
      return;
    }
    if (run.phase === "ready") {
      if (c === "start" && run.qs.length) { run.phase = "q"; begin(); }
      else if (c === "absent") { t.results = t.results || {}; t.results[s.id] = { status: "absent", at: Date.now() }; put("tests", t); goNext(); }
    } else if (run.phase === "q") {
      if (d.i != null && d.i !== run.i) { late(c, d.i); return; } // أمر متأخر لسؤال سابق
      if (run.reveal && (c === "ok" || c === "no")) { late(c, run.i); return; }
      if (c === "ok") mark(true, false); else if (c === "no") mark(false, false); else if (c === "next") next(); else if (c === "pause") togglePause();
      // الجوال انتهى عدّاده: نعتمد عليه إذا تأخر مؤقت هذا الجهاز (مثلاً الصفحة في الخلفية)
      else if (c === "timeout" && !run.paused && performance.now() - run.qStart >= total - 1500) mark(false, true);
    } else if (run.phase === "done") { if (c === "nextStudent") goNext(); else late(c, d.i); }
  };
  // ضغطة صح/خطأ من الجوال وصلت بعد انتهاء وقت السؤال (الإنترنت بطيء في الجوال): نعتمد ضغطة المعلم بدل «انتهى الوقت».
  // لا نغيّر سؤالاً علّمه المعلم بنفسه على الشاشة
  function late(c, j) {
    if (c !== "ok" && c !== "no") return;
    const rr = run.phase === "done" ? t.results?.[s.id] : null;
    const q = (rr ? rr.items : run.qs)?.[j];
    if (!q || !q.to || j >= (rr ? rr.items.length : answered())) return;
    q.ok = c === "ok"; q.to = false;
    if (rr) { rr.edited = true; put("tests", t); }
    force();
  }
  useRemoteHost(remoteState(), onCmd);
  // عدد الأسئلة التي أُجيب عنها (السؤال الحالي يُحسب بعد ظهور جوابه)
  function answered() { return run.i + (run.reveal ? 1 : 0); }
  function remoteState() {
    if (!t || !s || !run) return { phase: "idle" };
    const q = run.phase === "q" ? run.qs[run.i] : null; const x = run.phase === "done" ? sc(t.results[s.id]) : null;
    // الأسئلة التي يستطيع المعلم تعديل علامتها من الجوال
    const done = run.phase === "q" ? run.qs.slice(0, answered()) : run.phase === "done" ? t.results[s.id]?.items || [] : null;
    return {
      phase: run.phase, name: s.name, info: `اختبار ${opName(t.op)} · ${testScope(t)}`, i: run.i, total: run.qs.length,
      q: q ? qText(q) : null, ans: q ? n(qAns(q)) : null, div: q?.op === "div", reveal: !!run.reveal, ok: q?.ok ?? null, to: !!q?.to,
      // remain: الوقت الباقي لحظة بدء السؤال أو استئنافه، والجوال يعدّ بساعته هو (ساعتا الجهازين قد تختلفان)
      paused: !!run.paused, remain: timed && q && !run.paused && !run.reveal ? Math.round(run.remain) : null, seg: run.seg || 0,
      left: timed && q && run.paused ? total - (run.pausedAt - run.qStart) : null, secs: t.seconds,
      score: x ? `${n(x.c)}/${n(x.total)}` : null, pct: x ? pct(x.p) : null, avg: x ? secs(x.avgMs) : null,
      wrong: x ? t.results[s.id].items.filter((w) => !w.ok).map((w) => ({ q: qText(w), a: n(qAns(w)), to: !!w.to })) : null, next: run.phase !== "q" ? nextStud()?.name || null : null, ar: isAr(),
      cur: s.id, students: run.phase !== "q" ? studentList(testStudents(t), t) : null,
      items: done ? done.map((w) => ({ q: qText(w), a: n(qAns(w)), ok: !!w.ok, to: !!w.to })) : null,
    };
  }
  const remoteBtn = <div className="run-tools"><FullscreenButton /><RemoteButton onClick={() => setQrOpen(true)} /></div>;
  const qrModal = <RemoteQr open={qrOpen} onClose={() => setQrOpen(false)} />;

  // السهم بين الطلاب قبل البدء وبعد الانتهاء: من لم يُختبر فقط (حتى لا تُستبدل نتيجة بالغلط).
  // سهما الكيبورد قبل البدء فقط، لأنهما أثناء الاختبار صح/خطأ وقد تتأخر آخر ضغطة
  const nav = () => <StudentNav plain keys={run.phase === "ready" && !qrOpen} list={testStudents(t).filter((z) => z.id === s.id || !t.results?.[z.id])} id={s.id} onGo={(sid) => go("run", t.id, null, sid, { replace: true })} />;

  if (!t || !s) return <Shell title="الاختبار" back={["home"]}><Empty title="الاختبار أو الطالب غير موجود" /></Shell>;
  const back = ["test", t.id];

  if (run.phase === "ready") return (
    <Shell title="الاختبار" back={back}><div className="run">
      <Avatar name={s.name} className="size-16 rounded-2xl text-2xl" /><h1 className="text-4xl">{s.name}</h1>
      <p className="text-muted-foreground">اختبار {opName(t.op)} · {testScope(t)}</p>
      <p>{n(run.qs.length)} سؤالاً · {timed ? `${n(t.seconds)} ثوانٍ لكل سؤال. إذا انتهى الوقت يُحسب السؤال خطأ.` : "بدون وقت: السؤال يبقى حتى تضغط صح أو خطأ."}</p>
      <Button variant="warm" size="xl" className="h-16 text-xl" disabled={!run.qs.length}
        onClick={() => { run.phase = "q"; begin(); }}><Icon name="play" /> ابدأ الآن</Button>
      {remoteBtn}{nav()}
    </div>{qrModal}</Shell>
  );

  if (run.phase === "done") {
    // الدرجة لا تظهر على الشاشة المعروضة للطلاب: تظهر في جوال المعلم، وفي صفحة الاختبار والتقارير
    const nx = testStudents(t).find((z) => !t.results?.[z.id]);
    return (
      <Shell title="انتهى الاختبار" back={back}><div className="run">
        <Avatar name={s.name} className="size-16 rounded-2xl text-2xl" /><h1 className="text-4xl">{s.name}</h1>
        <div className="grid size-20 place-items-center rounded-full bg-success/15 text-5xl text-success">✓</div>
        <p className="font-display text-2xl font-bold">انتهى اختبارك، شكراً لك</p>
        {nx ? <Button variant="warm" size="xl" onClick={() => go("run", t.id, null, nx.id, { replace: true })}>الطالب التالي: {nx.name}</Button>
          : <Badge className="bg-success/15 px-3 py-1 text-base text-success">اختُبر جميع الطلاب</Badge>}
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={() => go("result", t.id, null, s.id)}>مراجعة وتعديل الدرجة</Button>
          <Button variant="outline" onClick={() => go("test", t.id)}>قائمة الطلاب</Button>
        </div>
        {remoteBtn}{nav()}
      </div>{qrModal}</Shell>
    );
  }

  const q = run.qs[run.i]; const rv = run.reveal; const left = run.paused ? total - (run.pausedAt - run.qStart) : run.left;
  return (
    <Shell title="الاختبار" back={back}><div className="run">
      <div className="run-top"><span className="run-name">{s.name}</span><span className="font-display tabular-nums text-muted-foreground">سؤال {n(run.i + 1)} من {n(run.qs.length)}</span>
        {rv ? <span /> : <Button variant="outline" size="sm" onClick={togglePause}>{run.paused ? "متابعة" : "إيقاف مؤقت"}</Button>}</div>
      <div className="prog"><i style={{ width: (run.i * 100) / run.qs.length + "%" }} /></div>
      {timed && <div className={"timer-ring " + (left <= 3000 ? "low" : "")}><svg viewBox="0 0 120 120"><circle className="bg" cx="60" cy="60" r="52" />
        <circle className="fg" cx="60" cy="60" r="52" strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - left / total)} /></svg>
        <div className="secs">{n(Math.ceil(left / 1000))}</div></div>}
      <div className={"question " + (q.op === "div" ? "div " : "") + (rv ? (q.ok ? "r-ok" : "r-no") : "")} dir="rtl">{qText(q)} = <span className="qa">{rv ? n(qAns(q)) : "؟"}</span></div>
      {rv ? <div className={"reveal " + (q.ok ? "ok" : "no")}><b>{q.to ? "انتهى الوقت" : q.ok ? "✓ إجابة صحيحة" : "✗ إجابة خاطئة"}</b>
        <Button variant="outline" size="lg" onClick={next}>{run.i + 1 < run.qs.length ? "السؤال التالي" : "عرض النتيجة"}</Button></div>
        : <div className="marks"><button type="button" className="mk ok" onClick={() => mark(true, false)}>✓ صح</button><button type="button" className="mk no" onClick={() => mark(false, false)}>✗ خطأ</button></div>}
      <ConfirmButton variant="ghost" className="text-destructive" confirmText="إلغاء محاولة الطالب؟" desc="لن تُحفظ إجاباته في هذه المحاولة." action="إلغاء المحاولة"
        onConfirm={() => go("test", t.id)}>إلغاء المحاولة</ConfirmButton>
      {run.paused && <Badge className="bg-warm/30 text-foreground">متوقف مؤقتاً</Badge>}
      {remoteBtn}
    </div>{qrModal}</Shell>
  );
}
