import { Fragment, useLayoutEffect, useReducer, useRef, useState } from "react";
import { db, settings, displayName } from "../lib/store.js";
import { go, bulk } from "../lib/router.js";
import { n, pct, secs, grade, opName, fmtDate, shuffle, scoreColor, T10, toast, testScope, isTables, timeText } from "../lib/util.js";
import { testMates, testStats, sc, qText, classStudents, classAgg, reportIds, periodText, studentAgg, pctG, gradeOf } from "../lib/stats.js";
import { planData, TRICKS, explainFact, splitFact, targetFacts } from "../lib/plan.js";
import { getFam } from "../lib/section.js";
import { arithPlanData, arithTargets, arithChallenge, arithText, arithAns, explainArith, sampleSkill, SKILLS, FAM_NAME } from "../lib/arith.js";
import { Icon, Kpi, Logo, Btn, useBusy, nextFrame, Spinner } from "../components/app.jsx";
import { StudentNav } from "../components/student-nav.jsx";
import { FullscreenIcon } from "../components/fullscreen.jsx";
import { Progress } from "../components/ui/progress.jsx";
import { Button } from "../components/ui/button.jsx";
import { HBars, ColChart, LineChart, HeatMap, Facts } from "../components/charts.jsx";

const DocHead = ({ noDate }) => (
  <div className="dh"><div className="dh-brand"><Logo /><div><b>{settings().school || "جداولي"}</b><span>المعلم: {displayName()}</span></div></div>
    {!noDate && <div className="dh-date">{fmtDate(Date.now())}</div>}</div>
);
const Sec = ({ title, children }) => <div className="dsec"><h2>{title}</h2>{children}</div>;
// توقيع المعلم: صورة يرفعها من الإعدادات (محفوظة في حسابه)، وإلا نقاط للتوقيع باليد
const sigImg = () => db.data.meta.signature?.img;
const SigLine = () => (sigImg() ? <img className="sig-img" src={sigImg()} alt="توقيع المعلم" /> : <span>..........</span>);
const Sign = ({ a = "تقييم المعلم", b = "توقيع ولي الأمر" }) => <div className="row sign-row" style={{ gap: 40 }}><span>{a}: {a === "توقيع المعلم" ? <SigLine /> : ".........."}</span><span>{b}: ..........</span></div>;
// تذييل كل صفحة في ورقة العمل: توقيع المعلم، توقيع ولي الأمر، رقم الصفحة
const WsFoot = ({ p, k }) => (
  <div className="ws-foot"><span className="wf-sig">توقيع المعلم: <SigLine /></span><span>توقيع ولي الأمر: ..............</span>
    <span className="wf-pg">صفحة {n(p)} من {n(k)}</span></div>
);

function ChunkMatrix({ studs, asc, ids }) {
  const per = 6, parts = []; for (let i = 0; i < asc.length; i += per) parts.push(asc.slice(i, i + per));
  return parts.map((p, pi) => (
    <div key={pi} className="stack" style={{ gap: 6 }}>
      {parts.length > 1 && <p className="hint">الاختبارات {n(pi * per + 1)}–{n(pi * per + p.length)} من {n(asc.length)}</p>}
      <div className="tbl-wrap mtx"><table className="tbl">
        <thead><tr><th>الطالب</th>{p.map((t, i) => <th key={t.id}>{n(pi * per + i + 1)}. {opName(t.op)}<br />{fmtDate(t.date, true)}</th>)}<th>المتوسط العام</th></tr></thead>
        <tbody>{studs.map((s) => {
          const a = studentAgg(s.id, ids);
          return <tr key={s.id}><td>{s.name}</td>{p.map((t) => { const r = t.results?.[s.id]; const x = sc(r); return <td key={t.id}>{r?.status === "absent" ? "غائب" : x ? <><b style={{ color: scoreColor(x.p) }}>{pct(x.p)}</b><small className="cell-grade">{grade(x.c, x.total)}</small></> : "—"}</td>; })}<td><><b>{pct(a.avg)}</b><small className="cell-grade">{gradeOf(a.avg, a.total)}</small></></td></tr>;
        })}</tbody>
        <tfoot><tr><td>متوسط الاختبار</td>{p.map((t) => { const st = testStats(t); return <td key={t.id}>{pctG(st.avg, st.total)}</td>; })}<td /></tr></tfoot>
      </table></div>
    </div>
  ));
}

function TestDoc({ t }) {
  const st = testStats(t); const c = db.data.classes[t.classId]; const ranked = st.done.slice().sort((a, b) => b.x.p - a.x.p);
  return <>
    <section className="sheet"><DocHead />
      <h1 className="dtitle">تقرير اختبار {opName(t.op)} · {c?.name}</h1>
      <p className="dsub">{fmtDate(t.date)} · {testScope(t)} · {n(t.count)} سؤال · {timeText(t)}{t.strict ? " · استبعاد نهائي" : ""}</p>
      <div className="kpis"><Kpi v={pct(st.avg)} label={`المتوسط · ${grade(st.avgC, st.total)}`} /><Kpi v={pct(st.max)} label={`الأعلى · ${grade(st.best?.c, st.total)}`} />
        <Kpi v={pct(st.min)} label={`الأقل · ${grade(st.worst?.c, st.total)}`} /><Kpi v={`${n(st.done.length)}/${n(st.studs.length)}`} label={`أنهوا · ${n(st.absent)} غائب`} /></div>
      <Sec title="درجات الطلاب"><HBars items={ranked.map((d) => ({ label: d.s.name, p: d.x.p, v: `${grade(d.x.c, d.x.total)} · ${pct(d.x.p)}` }))} /></Sec>
      {isTables(t.op) && <Sec title="الدقة في كل جدول"><ColChart tables={st.tables} /></Sec>}
      <Sec title="أكثر الأسئلة خطأً"><Facts list={st.facts} op={t.op} /></Sec>
    </section>
    <section className="sheet"><Sec title="التفاصيل"><table className="dtable"><thead><tr><th>#</th><th>الطالب</th><th>الدرجة</th><th>النسبة</th><th>الزمن</th><th>الأسئلة الخاطئة</th></tr></thead><tbody>
      {st.studs.map((s, i) => { const r = t.results?.[s.id]; const x = sc(r);
        return <tr key={s.id}><td>{n(i + 1)}</td><td className="r">{s.name}</td><td>{r?.status === "absent" ? "غائب" : x ? `${n(x.c)}/${n(x.total)}` : "—"}</td><td>{x ? pct(x.p) : "—"}</td><td>{x ? secs(x.avgMs) : "—"}</td>
          <td className="r" dir="rtl">{x ? r.items.filter((q) => !q.ok).map(qText).join("، ") || "—" : "—"}</td></tr>; })}
    </tbody></table></Sec></section>
  </>;
}

function ClassDoc({ cid, fam }) {
  const c = db.data.classes[cid]; const studs = classStudents(cid); const ids = reportIds(cid, fam); const ag = classAgg(cid, ids);
  const sa = studs.map((s) => ({ s, a: studentAgg(s.id, ids) })); const avgs = sa.map((x) => x.a.avg).filter((x) => x != null);
  return <>
    <section className="sheet"><DocHead />
      <h1 className="dtitle">التقرير الشامل · {FAM_NAME[fam]} · {c.name}</h1><p className="dsub">{n(ag.tests.length)} اختبار · {n(studs.length)} طالب · {periodText(ag.tests)}</p>
      <div className="kpis"><Kpi v={pct(avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : null)} label={`متوسط الفصل${ag.total && avgs.length ? " · " + gradeOf(avgs.reduce((a, b) => a + b, 0) / avgs.length, ag.total) : ""}`} /><Kpi v={n(avgs.filter((x) => x >= 90).length)} label="متقن" />
        <Kpi v={n(avgs.filter((x) => x >= 70 && x < 90).length)} label="جيد" /><Kpi v={n(avgs.filter((x) => x < 70).length)} label="يحتاج دعماً" /></div>
      <Sec title="متوسط الفصل في كل اختبار"><LineChart points={ag.tests.map((t) => ({ label: fmtDate(t.date, true), p: testStats(t).avg })).filter((x) => x.p != null)} /></Sec>
      {fam === "x" && <Sec title="دقة الفصل في كل جدول"><ColChart tables={ag.tables} /></Sec>}
      <Sec title="أكثر الأسئلة خطأً"><Facts list={ag.facts} /></Sec>
    </section>
    <section className="sheet">
      <Sec title="متوسط كل طالب"><HBars items={sa.filter((x) => x.a.avg != null).sort((x, y) => y.a.avg - x.a.avg).map((x) => ({ label: x.s.name, p: x.a.avg, v: pctG(x.a.avg, x.a.total) }))} /></Sec>
      <Sec title="درجات الاختبارات"><ChunkMatrix studs={studs} asc={ag.tests} ids={ids} /></Sec>
    </section>
  </>;
}

function StudentDoc({ sid, fam }) {
  const s = db.data.students[sid]; const c = db.data.classes[s.classId]; const a = studentAgg(sid, null, fam);
  const skills = fam === "pm" ? arithPlanData(sid)?.tbl || [] : [];
  return <>
    <section className="sheet"><DocHead />
      <h1 className="dtitle">تقرير الطالب · {FAM_NAME[fam]} · {s.name}</h1><p className="dsub">{c?.name}</p>
      <div className="kpis"><Kpi v={pct(a.avg)} label={`المتوسط${a.total ? " · " + gradeOf(a.avg, a.total) : ""}`} /><Kpi v={secs(a.avgMs)} label="زمن الإجابة" /><Kpi v={n(a.done.length)} label="اختبار" /><Kpi v={n(a.absent)} label="غياب" /></div>
      <Sec title="تطور الدرجات"><LineChart points={a.done.map((e) => ({ label: fmtDate(e.t.date, true), p: e.x.p }))} /></Sec>
      {fam === "x" ? <><Sec title="الدقة في كل جدول"><ColChart tables={a.tables} /></Sec>
      <Sec title="خريطة الإتقان"><HeatMap a={a} /></Sec></> : skills.length > 0 && <Sec title="الدقة في كل مهارة"><HBars items={skills.map((v) => ({ label: v.name, p: v.p }))} /></Sec>}
    </section>
    <section className="sheet"><Sec title="سجل الاختبارات"><table className="dtable"><thead><tr><th>التاريخ</th><th>النوع</th><th>{fam === "x" ? "الجداول" : "الأعداد"}</th><th>الدرجة</th><th>الأسئلة الخاطئة</th></tr></thead><tbody>
      {a.h.map((e) => <tr key={e.t.id}><td>{fmtDate(e.t.date, true)}</td><td>{opName(e.t.op)}</td><td>{testScope(e.t, true)}</td>
        <td>{e.r.status === "absent" ? "غائب" : `${n(e.x.c)}/${n(e.x.total)} (${pct(e.x.p)})`}</td>
        <td className="r" dir="rtl">{e.x ? e.r.items.filter((q) => !q.ok).map(qText).join("، ") || "—" : "—"}</td></tr>)}
    </tbody></table></Sec></section>
  </>;
}

function PlanDoc({ d }) {
  const { s, c, a, weak, slow, strong, wrongFacts, hadDiv, focus, lv } = d;
  const fw = [...weak, ...slow].map((v) => v.t); const weeks = [];
  if (fw.length) {
    const ch = []; for (let i = 0; i < fw.length && ch.length < 3; i += 2) ch.push(fw.slice(i, i + 2)); if (fw.length > 6) ch[2] = ch[2].concat(fw.slice(6));
    ch.forEach((x, i) => weeks.push({ h: `الأسبوع ${n(i + 1)}`, b: `جدول ${x.map(n).join(" و")}`, d: "قراءة الجدول، بطاقات الحقائق الخاطئة، وتحدي سرعة قصير يومياً." }));
    weeks.push({ h: `الأسبوع ${n(weeks.length + 1)}`, b: "مراجعة شاملة", d: "خلط الجداول السابقة مع الحقائق الخاطئة، ثم إعادة الاختبار في الفصل." });
  }
  return <>
    <section className="sheet"><DocHead />
      <div className="between"><div><h1 className="dtitle">الخطة العلاجية · {s.name}</h1><p className="muted">{c?.name}</p></div>
        <span className="lvl" style={{ background: `color-mix(in srgb,${lv.c} 14%,#fff)`, color: lv.c }}>{lv.t}</span></div>
      <div className="kpis"><Kpi v={pct(a.avg)} label={`متوسط ${n(a.done.length)} اختبار${a.total ? " · " + gradeOf(a.avg, a.total) : ""}`} /><Kpi v={secs(a.avgMs)} label="زمن الإجابة" /><Kpi v={n(wrongFacts.length)} label="حقيقة تحتاج تدريباً" /><Kpi v={n(a.absent)} label="غياب" /></div>
      <Sec title="الدقة في كل جدول"><ColChart tables={a.tables} /></Sec>
      <Sec title="التشخيص">
        <p><b>نقاط القوة:</b> {strong.length ? strong.map((v) => `جدول ${n(v.t)} (${pct(v.p)})`).join("، ") : "لم يصل بعد إلى إتقان ٩٠٪ في أي جدول."}</p>
        <p><b>يحتاج تدريباً:</b> {weak.length ? weak.map((v) => `جدول ${n(v.t)} (دقة ${pct(v.p)})`).join("، ") : "لا توجد جداول ضعيفة."}</p>
        {slow.length > 0 && <p><b>صحيح لكنه بطيء:</b> {slow.map((v) => `جدول ${n(v.t)} (${secs(v.avgMs)})`).join("، ")}. البطء مع صحة الإجابة يعني أن الطالب يحسب ولا يستحضر الحقيقة من الذاكرة.</p>}
      </Sec>
      {wrongFacts.length > 0 && <Sec title="الأخطاء وشرحها"><div className="learn">{wrongFacts.slice(0, 8).map((f, i) => (
        <div className="lcard" key={i}><div className="eq" dir="rtl">{n(f.t)} × {n(f.m)} = {n(f.t * f.m)}</div><p className="why"><b>الطريقة:</b> {explainFact(f.t, f.m)}</p><p className="hint">أخطأ {n(f.wrong)} من {n(f.tries)}</p></div>
      ))}</div></Sec>}
    </section>
    <section className="sheet"><DocHead />
      <Sec title="طريقة الحفظ">
        {focus.map((t) => <div className="trick" key={t}><h3>جدول {n(t)}</h3><p>{TRICKS[t]?.()}</p></div>)}
        <div className="trick"><h3>قاعدة الإبدال</h3><p>{n(3)} × {n(8)} = {n(8)} × {n(3)}، لذلك كل حقيقة يحفظها الطالب تعطيه حقيقتين، والجدول يصبح نصف ما يبدو عليه.</p></div>
        {hadDiv && <div className="trick"><h3>القسمة</h3><p>القسمة عكس الضرب. لحل {n(42)} ÷ {n(6)} اسأل نفسك: {n(6)} × كم = {n(42)}؟ من يحفظ حقيقة الضرب يعرف القسمة.</p></div>}
      </Sec>
      {weeks.length ? <Sec title="الخطة الأسبوعية"><div className="weeks">{weeks.map((w, i) => <div className="week" key={i}><b>{w.h}</b><span className="chip pri">{w.b}</span><p className="hint" style={{ marginTop: 6 }}>{w.d}</p></div>)}</div></Sec>
        : <Sec title="الخطة"><p>مستواه ممتاز. يكفيه تدريب سرعة مرتين أسبوعياً للمحافظة على مستواه.</p></Sec>}
      <Sec title="روتين يومي (١٠ دقائق)"><ul className="clean">
        <li><b>دقيقتان:</b> قراءة جدول الأسبوع بصوت مرتفع.</li>
        <li><b>٣ دقائق:</b> بطاقات الحقائق الخاطئة: السؤال على الوجه والجواب خلفه. البطاقة التي يجيبها صحيحة ٣ أيام متتالية تخرج من الرزمة.</li>
        <li><b>٣ دقائق:</b> كتابة كل حقيقة مع عكسها بالقسمة.</li>
        <li><b>دقيقتان:</b> تحدي سرعة: ١٠ أسئلة مع مؤقت، ومحاولة تحسين الزمن كل يوم.</li></ul></Sec>
      <Sec title="نصائح لولي الأمر"><ul className="clean">
        <li>جلسة قصيرة كل يوم أفضل من جلسة طويلة مرة في الأسبوع.</li>
        <li>اسأله الحقائق في السيارة أو أثناء المشي، بلا ورق.</li>
        <li>امدح التحسن والمحاولة، لا السرعة فقط.</li>
        <li>علّق ورقة الجدول الذي يتدرب عليه في مكان يراه يومياً.</li></ul></Sec>
      <Sign a="توقيع المعلم" />
    </section>
  </>;
}

// ---------- ورقة العمل العلاجية ----------
function DotArray({ sp }) {
  const c = 13, gap = sp.mode === "add" ? 8 : 0, W = sp.cols * c + 4, H = sp.rows * c + gap + 4; const els = [];
  for (let i = 0; i < sp.rows; i++) {
    const cls = sp.mode === "add" ? (i < sp.a1 ? "d1" : "d2") : i < 9 ? "d1" : "d3";
    const y = 2 + c / 2 + i * c + (sp.mode === "add" && i >= sp.a1 ? gap : 0);
    for (let j = 0; j < sp.cols; j++) els.push(<circle key={i + "-" + j} className={cls} cx={2 + c / 2 + j * c} cy={y} r="4.6" />);
    if (cls === "d3") els.push(<line key={"s" + i} className="strike" x1="1" x2={W - 1} y1={y} y2={y} />);
  }
  if (sp.mode === "add") els.push(<line key="cut" className="cut" x1="0" x2={W} y1={2 + sp.a1 * c + gap / 2} y2={2 + sp.a1 * c + gap / 2} />);
  return <svg className="dots" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: W }}>{els}</svg>;
}
function SplitEq({ sp }) {
  if (sp.mode === "sub") return <><span className="g1">{n(10)} × {n(sp.b)}</span> − <span className="g2">{n(1)} × {n(sp.b)}</span> = <span className="g1">{n(10 * sp.b)}</span> − <span className="g2">{n(sp.b)}</span> = <b>{n(9 * sp.b)}</b></>;
  return <><span className="g1">{n(sp.a1)} × {n(sp.b)}</span> + <span className="g2">{n(sp.a2)} × {n(sp.b)}</span> = <span className="g1">{n(sp.a1 * sp.b)}</span> + <span className="g2">{n(sp.a2 * sp.b)}</span> = <b>{n(sp.a * sp.b)}</b></>;
}
const Triangle = ({ f }) => (
  <svg className="tri" viewBox="0 0 120 104"><polygon points="60,4 116,100 4,100" /><line x1="22" y1="68" x2="98" y2="68" />
    <text x="60" y="54" className="tp">{n(f.t * f.m)}</text><text x="38" y="90">{n(f.t)}</text><text x="82" y="90">{n(f.m)}</text>
    <text x="60" y="90" className="op">×</text><text x="60" y="66" className="op">÷</text></svg>
);
const BX = () => <span className="bx" />;
// ورقة العمل فيها تمارين لكل أخطاء الطالب (حتى ٢٤)، فقد تطول أكثر من صفحتين.
// إذا كثرت الأخطاء نضع حقيقتين في كل سطر من جدول «انظر·غطِّ·اكتب» بمحاولتين، ويكبر تحدي الدقيقة حتى ٢٤ سؤالاً
const WIDE = 8;
const chalSize = (k) => (k <= 12 ? 12 : Math.min(24, Math.ceil(k / 4) * 4));
const chunk = (a, k) => { const out = []; for (let i = 0; i < a.length; i += k) out.push(a.slice(i, i + k)); return out; };
// head: رأس الجدول (يتكرر إذا بدأ الجزء صفحة جديدة)، wide: حقيقتان في كل سطر
function CCC({ items, text, wide, head = true }) {
  const tries = wide ? [1, 2] : [1, 2, 3];
  const th = <><th>الحقيقة</th><th className="fold" />{tries.map((k) => <Fragment key={k}><th>المحاولة {n(k)}</th><th>✓</th></Fragment>)}</>;
  const cells = (q) => (q ? <><td className="fact-c" dir="rtl">{text(q)}</td><td className="fold" />{tries.map((k) => <Fragment key={k}><td /><td className="ck" /></Fragment>)}</>
    : <td className="cc-none" colSpan={2 + tries.length * 2} />);
  const rows = []; for (let i = 0; i < items.length; i += wide ? 2 : 1) rows.push(wide ? [items[i], items[i + 1]] : [items[i]]);
  // عرض الأعمدة ثابت، فيبقى الجزء التالي من الجدول (بدون رأس) بنفس شكل الجزء الأول
  const cols = <><col className="cc-fact" /><col className="cc-fold" />{tries.map((k) => <Fragment key={k}><col /><col className="cc-ck" /></Fragment>)}</>;
  return (
    <table className={"ccc" + (wide ? " wide" : "") + (head ? "" : " cont")}><colgroup>{cols}{wide && <><col className="cc-sp" />{cols}</>}</colgroup>{head && <thead><tr>{th}{wide && <><th className="cc-sp" />{th}</>}</tr></thead>}
      <tbody>{rows.map((rw, i) => <tr key={i}>{cells(rw[0])}{wide && <><td className="cc-sp" />{cells(rw[1])}</>}</tr>)}</tbody></table>
  );
}
const ChalHint = ({ k }) => <p className="hint">حلّ الأسئلة في {k > 12 ? "دقيقتين" : "دقيقة واحدة"}. الزمن: ........ ثانية · الصحيح: ........ من {n(k)}</p>;

// ---------- توزيع ورقة العمل على الصفحات ----------
// نقيس كل جزء بعرض A4 (في نسخة مخفية) ونوزّع الأجزاء على الصفحات بدون قصّ.
// عدد الصفحات زوجي (للطباعة على الوجهين) أو صفحة واحدة: إذا طلع فردياً نضيف صفحة «تدريب إضافي»
const PAGE_H = 1040; // ارتفاع محتوى صفحة A4 بعد الهوامش (بالبكسل): ملف PDF فيه ١٠٥١ والطباعة (٢٩٦mm بهامش ١٠mm) فيها ١٠٤٣
const GAP = 18; // المسافة بين الأجزاء (نفس gap في .sheet)
// الفراغ في أي صفحة يُملأ بأسئلة «تدريب إضافي» (سطور من ٤ أسئلة)، وكذلك صفحة التدريب التي تجعل العدد زوجياً
const FILL_COLS = 4;
export function paginate(hBlocks, hName, hFoot, fillHead = 0, fillRow = 0) {
  const room = PAGE_H - GAP - hFoot; // كل صفحة في أسفلها التذييل (التوقيعان ورقم الصفحة)
  const pages = []; let cur = [], used = 0;
  hBlocks.forEach((h, i) => {
    const started = cur.length > 0 || pages.length > 0; // الصفحات بعد الأولى تبدأ بسطر الاسم
    if (cur.length && used + GAP + h > room) { pages.push({ items: cur, used }); cur = []; used = hName; }
    used += (started ? GAP : 0) + h; cur.push(i);
  });
  pages.push({ items: cur });
  // عدد فردي أكثر من صفحة: صفحة تدريب إضافي في الآخر
  pages[pages.length - 1].used = used;
  if (pages.length > 1 && pages.length % 2) pages.push({ items: [], used: hName });
  if (fillRow > 0) pages.forEach((p) => {
    const rows = Math.floor((room - p.used - GAP - fillHead) / fillRow);
    if (rows >= 1) p.fill = Math.min(rows, 40);
  });
  return pages;
}
function PagedSheet({ blocks, nameRow, fill, pool }) {
  const ref = useRef(null);
  const [pages, setPages] = useState(null);
  const [measuring, setMeasuring] = useState(true);
  useLayoutEffect(() => {
    let alive = true;
    const measure = () => {
      const el = ref.current; if (!el || !alive) return;
      const [hName, hFoot, h1, h2, ...hb] = [...el.children].map((c) => c.getBoundingClientRect().height);
      const row = h2 - h1; // ارتفاع سطر أسئلة واحد مع المسافة
      setPages(paginate(hb, hName, hFoot, h1 - row, row));
    };
    measure();
    // نعيد القياس بعد جاهزية الخطوط (قد يتغير طول النص)
    (document.fonts?.ready || Promise.resolve()).then(() => { measure(); if (alive) setMeasuring(false); });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // أسئلة الفراغات: كل صفحة تأخذ أسئلة مختلفة من القائمة بالترتيب
  let off = 0;
  const fills = (pages || []).map((p) => { if (!p.fill) return null; const k = p.fill * FILL_COLS; const qs = pool.slice(off, off + k); off += k; return qs; });
  return <>
    {measuring && <section className="sheet measure" ref={ref} aria-hidden="true">
      <div>{nameRow}</div><div><WsFoot p={1} k={2} /></div>
      <div>{fill(pool.slice(0, FILL_COLS))}</div><div>{fill(pool.slice(0, FILL_COLS * 2))}</div>{blocks.map((b, i) => <div key={i}>{b(true)}</div>)}</section>}
    {pages?.map((p, pi) => (
      <section className="sheet ws-page" key={pi}>
        {pi > 0 && nameRow}
        {p.items.map((i, k) => <Fragment key={i}>{blocks[i](k === 0)}</Fragment>)}
        {fills[pi] && fill(fills[pi])}
        <WsFoot p={pi + 1} k={pages.length} />
      </section>
    ))}
  </>;
}

// كتلة: عنوان القسم مع أول جزء، والأجزاء التالية وحدها (حتى يمكن أن تنتقل لصفحة جديدة)
const secBlocks = (title, hint, parts, render) => parts.map((p, i) => (top) => (i === 0
  ? <Sec title={title}>{hint && <p className="hint">{hint}</p>}{render(p, true)}</Sec> : render(p, top)));

function SheetDoc({ d }) {
  const { s, c, focus, hadDiv } = d;
  // الأسئلة العشوائية تُحسب مرة واحدة (القياس ثم العرض يجب أن يكونا لنفس الأسئلة)
  const [x] = useState(() => {
    const tg = targetFacts(d); const main = focus[0] || tg[0]?.t || 7;
    const key = (q) => Math.min(q.t, q.m) + "|" + Math.max(q.t, q.m);
    // تحدي الدقيقة: كل الحقائق المستهدفة (بترتيب عشوائي للعددين)، ثم نكمل من جدول التركيز، ثم بعكس ترتيب العددين
    const mkChal = (size) => {
      const ch = tg.map((f) => (Math.random() < 0.5 ? f : { t: f.m, m: f.t }));
      shuffle(T10.map((m) => ({ t: main, m }))).forEach((q) => { if (ch.length < size && !ch.some((y) => key(y) === key(q))) ch.push(q); });
      for (const f of shuffle(ch.slice())) { if (ch.length >= size) break; if (f.t !== f.m && !ch.some((y) => y.t === f.m && y.m === f.t)) ch.push({ t: f.m, m: f.t }); }
      return shuffle(ch).slice(0, size).map((q, i) => ({ ...q, op: (hadDiv ? i % 3 === 2 : i % 4 === 3) ? "div" : "mul" }));
    };
    // أسئلة التدريب الإضافي (لملء الفراغات): من الجداول الأخرى (٢–٩) غير الحقائق المستهدفة، ثم نكرر بترتيب آخر إذا احتجنا
    const tk = new Set(tg.map(key)); const pairs = [];
    for (let a = 2; a <= 9; a++) for (let b = a; b <= 9; b++) pairs.push({ t: a, m: b });
    const other = pairs.filter((q) => !tk.has(key(q))); const base = other.length >= 12 ? other : pairs;
    const pool = [];
    while (pool.length < 240) shuffle(base.slice()).forEach((q) => pool.push(Math.random() < 0.5 ? q : { t: q.m, m: q.t }));
    return { tg, main, chal: mkChal(chalSize(tg.length)), pool: pool.map((q, i) => ({ ...q, op: (hadDiv ? i % 3 === 2 : i % 4 === 3) ? "div" : "mul" })) };
  });
  const { tg, main, chal } = x; const wide = tg.length > WIDE; const fact = (f) => `${n(f.t)} × ${n(f.m)} = ${n(f.t * f.m)}`;
  const qTxt = (q) => (q.op === "div" ? `${n(q.t * q.m)} ÷ ${n(q.t)}` : `${n(q.t)} × ${n(q.m)}`);
  const blanks = (list) => <div className={"blanks " + (list.length > 12 ? "c4" : "c3")}>{list.map((q, i) => <div className="blank" dir="rtl" key={i}><span>{qTxt(q)} =</span><span className="ln" /></div>)}</div>;
  const blocks = [
    () => <div className="ws-block"><DocHead noDate />
      <h1 className="dtitle">ورقة عمل علاجية · حقائق الضرب</h1>
      <div className="ws-id"><div>الاسم: <b>{s.name}</b></div><div>الفصل: <b>{c?.name}</b></div><div /></div>
      <div className={"goal" + (wide ? " many" : "")}><b>هدفي هذا الأسبوع أن أحفظ:</b> {tg.map((f, i) => <span className="gchip" dir="rtl" key={i}>{fact(f)}</span>)}</div></div>,
    ...secBlocks("١. أرى وأفهم", "كل نقطة تمثل واحداً. نقسم المجموعة الكبيرة إلى جزأين نعرفهما، ثم نجمع.", chunk(tg, 3), (row) => (
      <div className="arrays">{row.map((f, i) => { const sp = splitFact(f.t, f.m);
        return <div className="acard" key={i}><div className="eq" dir="rtl">{fact(f)}</div>
          {sp ? <><DotArray sp={sp} /><p className="split" dir="rtl"><SplitEq sp={sp} /></p></> : <p className="split">{explainFact(f.t, f.m)}</p>}</div>; })}</div>)),
    ...secBlocks("٢. انظر · غطِّ · اكتب · تحقّق", "اقرأ الحقيقة بصوت مرتفع، ثم غطِّها أو اطوِ الورقة على الخط المنقّط، واكتبها من ذاكرتك، ثم اكشفها وضع ✓ إذا كانت صحيحة.",
      chunk(tg, wide ? 8 : 4), (part, top) => <CCC items={part} text={fact} wide={wide} head={top} />),
    ...secBlocks("٣. مثلث العائلة", "الأعداد الثلاثة في المثلث تكوّن أربع حقائق: اثنتان ضرب واثنتان قسمة.", chunk(tg, 2), (row) => (
      <div className="fams">{row.map((f, i) => <div className="fam" key={i}><Triangle f={f} /><div className="famq" dir="rtl">
        <div><BX /> × <BX /> = <BX /></div><div><BX /> × <BX /> = <BX /></div><div><BX /> ÷ <BX /> = <BX /></div><div><BX /> ÷ <BX /> = <BX /></div></div></div>)}</div>)),
    () => <Sec title={`٤. أكمل جدول ${n(main)}`}><div className="ladder">{T10.map((m) => <div className="rung" dir="rtl" key={m}><span>{n(main)} × {n(m)}</span><span className="ln" /></div>)}</div></Sec>,
    () => <Sec title="٥. تحدي الدقيقة"><ChalHint k={chal.length} />{blanks(chal)}</Sec>,
  ];
  return <PagedSheet blocks={blocks} nameRow={<div className="ws-id"><div>الاسم: <b>{s.name}</b></div><div /><div /></div>}
    pool={x.pool} fill={(qs) => <FillSec k={qs.length}><div className="blanks c4">{qs.map((q, i) => <div className="blank" dir="rtl" key={i}><span>{qTxt(q)} =</span><span className="ln" /></div>)}</div></FillSec>} />;
}
const FillSec = ({ k, children }) => <div className="dsec"><h2>تدريب إضافي <small className="fill-score">الصحيح: ........ من {n(k)}</small></h2>{children}</div>;

// ---------- الجمع والطرح: الخطة وورقة العمل ----------
// إطار العشرة: نقاط العدد الأول بالأخضر والثاني بالبرتقالي، فيظهر تكملة العشرة. وفي الطرح نشطب النقاط المطروحة
function TenFrame({ q }) {
  const c = 15, gap = 10, frames = q.op === "add" && q.t + q.m > 10 ? 2 : 1, W = frames * 5 * c + (frames - 1) * gap + 4, H = 2 * c + 4; const els = [];
  const total = q.op === "add" ? q.t + q.m : q.t;
  for (let f = 0; f < frames; f++) for (let i = 0; i < 10; i++) {
    const k = f * 10 + i; const x = W - 2 - c - (f * (5 * c + gap) + (i % 5) * c), y = 2 + Math.floor(i / 5) * c; // نملأ من اليمين مثل كتاب المدرسة
    els.push(<rect key={"r" + k} x={x} y={y} width={c} height={c} fill="none" stroke="var(--line)" />);
    if (k < total) {
      const second = q.op === "add" ? k >= Math.max(q.t, q.m) : k >= q.t - q.m; // في الجمع نبدأ بالعدد الأكبر مثل الشرح
      els.push(<circle key={"c" + k} className={q.op === "add" && second ? "d2" : "d1"} cx={x + c / 2} cy={y + c / 2} r="5" />);
      if (q.op === "sub" && second) els.push(<line key={"s" + k} className="strike" x1={x + 2} y1={y + c - 2} x2={x + c - 2} y2={y + 2} />);
    }
  }
  return <svg className="dots" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: W * 1.4 }}>{els}</svg>;
}
// تفكيك العددين إلى عشرات وآحاد (للأعداد من منزلتين)
function PlaceSplit({ q }) {
  const T = (x) => Math.floor(x / 10) * 10, O = (x) => x % 10;
  if (q.op === "add") return <><span className="g1">{n(T(q.t))} + {n(T(q.m))}</span> + <span className="g2">{n(O(q.t))} + {n(O(q.m))}</span> = <span className="g1">{n(T(q.t) + T(q.m))}</span> + <span className="g2">{n(O(q.t) + O(q.m))}</span> = <b>{n(q.t + q.m)}</b></>;
  return <>{n(q.t)} − <span className="g1">{n(T(q.m))}</span> − <span className="g2">{n(O(q.m))}</span> = {n(q.t - T(q.m))} − <span className="g2">{n(O(q.m))}</span> = <b>{n(q.t - q.m)}</b></>;
}
// مثلث العائلة للجمع والطرح: الكل في الأعلى والجزءان في الأسفل
const TrianglePM = ({ q }) => {
  const whole = q.op === "add" ? q.t + q.m : q.t, p1 = q.op === "add" ? q.t : q.m, p2 = q.op === "add" ? q.m : q.t - q.m;
  return <svg className="tri" viewBox="0 0 120 104"><polygon points="60,4 116,100 4,100" /><line x1="22" y1="68" x2="98" y2="68" />
    <text x="60" y="54" className="tp">{n(whole)}</text><text x="38" y="90">{n(p1)}</text><text x="82" y="90">{n(p2)}</text>
    <text x="60" y="90" className="op">+</text><text x="60" y="66" className="op">−</text></svg>;
};

function ArithPlanDoc({ d }) {
  const { s, c, a, weak, slow, strong, wrongFacts, focus, lv, ops } = d;
  const fw = [...weak, ...slow]; const weeks = [];
  if (fw.length) {
    for (let i = 0; i < fw.length && weeks.length < 3; i += 2) weeks.push({ h: `الأسبوع ${n(weeks.length + 1)}`, b: fw.slice(i, i + 2).map((v) => v.name).join(" و"), d: "شرح الطريقة بالأشياء أو الرسم، ثم بطاقات الأخطاء، وتحدي سرعة قصير يومياً." });
    weeks.push({ h: `الأسبوع ${n(weeks.length + 1)}`, b: "مراجعة شاملة", d: "خلط المهارات السابقة مع الأسئلة الخاطئة، ثم إعادة الاختبار في الفصل." });
  }
  const ex = wrongFacts.slice(0, 8);
  return <>
    <section className="sheet"><DocHead />
      <div className="between"><div><h1 className="dtitle">الخطة العلاجية · الجمع والطرح · {s.name}</h1><p className="muted">{c?.name}</p></div>
        <span className="lvl" style={{ background: `color-mix(in srgb,${lv.c} 14%,#fff)`, color: lv.c }}>{lv.t}</span></div>
      <div className="kpis"><Kpi v={pct(a.avg)} label={`متوسط ${n(a.done.length)} اختبار${a.total ? " · " + gradeOf(a.avg, a.total) : ""}`} /><Kpi v={secs(a.avgMs)} label="زمن الإجابة" /><Kpi v={n(wrongFacts.length)} label="سؤال يحتاج تدريباً" /><Kpi v={n(a.absent)} label="غياب" /></div>
      <Sec title="الدقة في كل مهارة"><HBars items={d.tbl.map((v) => ({ label: v.name, p: v.p }))} /></Sec>
      <Sec title="التشخيص">
        <p><b>نقاط القوة:</b> {strong.length ? strong.map((v) => `${v.name} (${pct(v.p)})`).join("، ") : "لم يصل بعد إلى إتقان ٩٠٪ في أي مهارة."}</p>
        <p><b>يحتاج تدريباً:</b> {weak.length ? weak.map((v) => `${v.name} (دقة ${pct(v.p)})`).join("، ") : "لا توجد مهارات ضعيفة."}</p>
        {slow.length > 0 && <p><b>صحيح لكنه بطيء:</b> {slow.map((v) => `${v.name} (${secs(v.avgMs)})`).join("، ")}. البطء مع صحة الإجابة يعني أنه يعدّ على أصابعه بدل أن يستعمل طريقة أسرع.</p>}
      </Sec>
      {ex.length > 0 && <Sec title="الأخطاء وشرحها"><div className="learn">{ex.map((f, i) => (
        <div className="lcard" key={i}><div className="eq" dir="rtl">{arithText(f)} = {n(arithAns(f))}</div><p className="why"><b>الطريقة:</b> {explainArith(f, f.level)}</p><p className="hint">أخطأ {n(f.wrong)} من {n(f.tries)}</p></div>
      ))}</div></Sec>}
    </section>
    <section className="sheet"><DocHead />
      <Sec title="طرق الحل">
        {focus.map((k) => <div className="trick" key={k}><h3>{SKILLS[k].name}</h3><p>{SKILLS[k].trick()}</p></div>)}
        {ops.sub && !focus.includes("think") && <div className="trick"><h3>الطرح عكس الجمع</h3><p>{SKILLS.think.trick()}</p></div>}
      </Sec>
      {weeks.length ? <Sec title="الخطة الأسبوعية"><div className="weeks">{weeks.map((w, i) => <div className="week" key={i}><b>{w.h}</b><span className="chip pri">{w.b}</span><p className="hint" style={{ marginTop: 6 }}>{w.d}</p></div>)}</div></Sec>
        : <Sec title="الخطة"><p>مستواه ممتاز. يكفيه تدريب سرعة مرتين أسبوعياً للمحافظة على مستواه.</p></Sec>}
      <Sec title="روتين يومي (١٠ دقائق)"><ul className="clean">
        <li><b>دقيقتان:</b> مراجعة الطريقة بالأشياء (أقلام، حبات، أصابع) أو بإطار العشرة.</li>
        <li><b>٣ دقائق:</b> بطاقات الأسئلة الخاطئة: السؤال على الوجه والجواب خلفه. البطاقة التي يجيبها صحيحة ٣ أيام متتالية تخرج من الرزمة.</li>
        <li><b>٣ دقائق:</b> كتابة كل حقيقة جمع مع حقيقتي الطرح المرتبطتين بها (مثلث العائلة).</li>
        <li><b>دقيقتان:</b> تحدي سرعة: ١٠ أسئلة مع مؤقت، ومحاولة تحسين الزمن كل يوم.</li></ul></Sec>
      <Sec title="نصائح لولي الأمر"><ul className="clean">
        <li>استعمل أشياء من البيت للعد والجمع والطرح، فالمحسوس يسبق المجرد.</li>
        <li>اسأله أسئلة سريعة أثناء التسوق أو في السيارة: «معك ٨ ريالات وصرفت ٥، كم بقي؟».</li>
        <li>شجّعه على قول الطريقة بصوت مرتفع، لا الجواب فقط.</li>
        <li>امدح التحسن والمحاولة، لا السرعة فقط.</li></ul></Sec>
      <Sign a="توقيع المعلم" />
    </section>
  </>;
}

function ArithSheetDoc({ d }) {
  const { s, c, mainOp, mainLevel } = d;
  // الأسئلة العشوائية تُحسب مرة واحدة (القياس ثم العرض يجب أن يكونا لنفس الأسئلة)
  const [x] = useState(() => {
    const tg = arithTargets(d);
    return {
      tg, chal: arithChallenge(d, tg, chalSize(tg.length)),
      // أسئلة التدريب الإضافي (لملء الفراغات): من أنواع الأسئلة التي اختُبر فيها الطالب
      pool: (() => { const out = [], seen = new Set(); for (let g = 0; g < 200 && out.length < 240; g++) for (const [op, lv] of d.kinds) for (const q of sampleSkill(null, lv, op)) { const k = op + q.t + "|" + q.m; if (seen.has(k) && g < 40) continue; seen.add(k); out.push(q); } return shuffle(out); })(),
      l2: [...sampleSkill(null, 2, mainOp), ...sampleSkill(null, 2, mainOp)].slice(0, 6),
      // أعداد من منزلتين ليست من مضاعفات العشرة (لتمرين الوصول إلى العشرة)
      tens: shuffle(Array.from({ length: 90 }, (_, i) => i + 11).filter((v) => v % 10 && v < 100)).slice(0, 9),
    };
  });
  const { tg, chal, l2, tens } = x; const wide = tg.length > WIDE;
  const sym = (op) => (op === "add" ? "+" : "−");
  const fact = (q) => `${arithText(q)} = ${n(arithAns(q))}`;
  const bl = (q, i) => <div className="blank" dir="rtl" key={i}><span>{n(q.t)} {sym(q.op)} {n(q.m)} =</span><span className="ln" /></div>;
  const blanks = (list) => <div className={"blanks " + (list.length > 12 ? "c4" : "c3")}>{list.map(bl)}</div>;
  const blanks4 = (list) => <div className="blanks c4">{list.map(bl)}</div>;
  const hint1 = [tg.some((q) => (q.level || 1) === 1) && "كل نقطة تمثل واحداً. في الجمع نكمّل العشرة أولاً، وفي الطرح نشطب ما نطرحه ونعدّ الباقي.", tg.some((q) => q.level === 3) && "مع العدد الكبير نكمّل إلى العشرة التالية في الجمع، وننزل إلى العشرة في الطرح.", tg.some((q) => q.level === 2) && "في الأعداد الكبيرة نفكّك كل عدد إلى عشرات (بالأخضر) وآحاد (بالبرتقالي)."].filter(Boolean).join(" ");
  const blocks = [
    () => <div className="ws-block"><DocHead noDate />
      <h1 className="dtitle">ورقة عمل علاجية · {FAM_NAME.pm}</h1>
      <div className="ws-id"><div>الاسم: <b>{s.name}</b></div><div>الفصل: <b>{c?.name}</b></div><div /></div>
      <div className={"goal" + (wide ? " many" : "")}><b>هدفي هذا الأسبوع أن أتقن:</b> {tg.map((q, i) => <span className="gchip" dir="rtl" key={i}>{fact(q)}</span>)}</div></div>,
    ...secBlocks("١. أرى وأفهم", hint1, chunk(tg, 3), (row) => (
      <div className="arrays">{row.map((q, i) => (
        <div className="acard" key={i}><div className="eq" dir="rtl">{fact(q)}</div>
          {q.level === 2 ? <p className="split" dir="rtl"><PlaceSplit q={q} /></p> : q.level === 3 ? <p className="split">{explainArith(q, 3)}</p> : <><TenFrame q={q} /><p className="split">{explainArith(q, 1)}</p></>}</div>))}</div>)),
    ...secBlocks("٢. انظر · غطِّ · اكتب · تحقّق", "اقرأ السؤال وجوابه بصوت مرتفع، ثم غطِّه أو اطوِ الورقة على الخط المنقّط، واكتبه من ذاكرتك، ثم اكشفه وضع ✓ إذا كان صحيحاً.",
      chunk(tg, wide ? 8 : 4), (part, top) => <CCC items={part} text={fact} wide={wide} head={top} />),
    ...secBlocks("٣. مثلث العائلة", "الأعداد الثلاثة في المثلث تكوّن أربع حقائق: اثنتان جمع واثنتان طرح.", chunk(tg, 2), (row) => (
      <div className="fams">{row.map((q, i) => <div className="fam" key={i}><TrianglePM q={q} /><div className="famq" dir="rtl">
        <div><BX /> + <BX /> = <BX /></div><div><BX /> + <BX /> = <BX /></div><div><BX /> − <BX /> = <BX /></div><div><BX /> − <BX /> = <BX /></div></div></div>)}</div>)),
    () => (mainLevel === 2
      ? <Sec title="٤. فكّك ثم احسب"><p className="hint">{mainOp === "add" ? "اجمع العشرات مع العشرات والآحاد مع الآحاد، ثم اكتب الجواب." : "اطرح العشرات أولاً ثم الآحاد، ثم اكتب الجواب."}</p>
        <div className="blanks">{l2.map((q, i) => {
          const T = Math.floor(q.m / 10) * 10, O = q.m % 10;
          const txt = q.op === "add" ? `${n(q.t)} + ${n(q.m)} = ${n(Math.floor(q.t / 10) * 10)} + ${n(T)} + ${n(q.t % 10)} + ${n(O)} =` : `${n(q.t)} − ${n(q.m)} = ${n(q.t)} − ${n(T)} − ${n(O)} =`;
          return <div className="blank" dir="rtl" key={i}><span>{txt}</span><span className="ln" /></div>;
        })}</div></Sec>
      : mainLevel === 3
      ? <Sec title={mainOp === "add" ? "٤. كمّل إلى العشرة التالية" : "٤. انزل إلى العشرة"}><div className="ladder">{tens.map((v) => <div className="rung" dir="rtl" key={v}>
        <span>{n(v)} {sym(mainOp)}</span><span className="ln" /><span>= {n(mainOp === "add" ? v + 10 - (v % 10) : v - (v % 10))}</span></div>)}</div></Sec>
      : <Sec title={mainOp === "add" ? "٤. أصدقاء العشرة" : "٤. الطرح من العشرة"}><div className="ladder">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => <div className="rung" dir="rtl" key={k}>
        <span>{mainOp === "add" ? `${n(k)} +` : `${n(10)} − ${n(k)} =`}</span><span className="ln" />{mainOp === "add" && <span>= {n(10)}</span>}</div>)}</div></Sec>),
    () => <Sec title="٥. تحدي الدقيقة"><ChalHint k={chal.length} />{blanks(chal)}</Sec>,
  ];
  return <PagedSheet blocks={blocks} nameRow={<div className="ws-id"><div>الاسم: <b>{s.name}</b></div><div /><div /></div>}
    pool={x.pool} fill={(qs) => <FillSec k={qs.length}>{blanks4(qs)}</FillSec>} />;
}

export default function DocView({ r }) {
  const [seed, reroll] = useReducer((x) => x + 1, 0);
  const [printing, runPrint] = useBusy();
  const [prog, setProg] = useState(null); // [الصفحة الحالية، عدد الصفحات] أثناء إنشاء الملف
  // ملوّن أو أبيض وأسود (للطابعة غير الملونة)، يُحفظ آخر اختيار على الجهاز
  const [bw, setBw] = useState(() => { try { return localStorage.getItem("mt_bw") === "1"; } catch { return false; } });
  const toggleBw = () => { const v = !bw; setBw(v); try { localStorage.setItem("mt_bw", v ? "1" : "0"); } catch { /* */ } };
  // تنزيل PDF مباشرة: أسرع من نافذة الطباعة، ونعرض تقدّم العمل صفحة بصفحة
  const download = async () => {
    if (prog) return;
    setProg([0, 0]); await nextFrame();
    try {
      const { sheetsToPdf } = await import("../lib/pdf.js");
      const sheets = [...document.querySelectorAll(".doc .sheet:not(.measure)")];
      await sheetsToPdf(sheets, fileName, (i, k) => setProg([i, k]));
      toast("نُزّل ملف PDF");
    } catch { toast("تعذّر إنشاء الملف. جرّب زر «طباعة» بدلاً منه"); }
    finally { setProg(null); }
  };
  const printNow = () => runPrint(async () => { await nextFrame(); await document.fonts?.ready; window.print(); });
  const kind = r.tab, id = r.id; let title = "", back = ["home"], body = null, extra = null;
  // fam: القسم (x = الضرب والقسمة، pm = الجمع والطرح) من الرابط، وإلا القسم الحالي
  const fam = r.id2 === "pm" || r.id2 === "x" ? r.id2 : getFam();
  if (kind === "test" && db.data.tests[id]) { title = "تقرير الاختبار"; back = ["test", id]; body = <TestDoc t={db.data.tests[id]} />; }
  else if (kind === "class" && db.data.classes[id]) { title = "تقرير الفصل"; back = ["class", id, "report"]; body = <ClassDoc cid={id} fam={fam} />; }
  else if (kind === "student" && db.data.students[id]) { title = "تقرير الطالب"; back = ["student", id]; body = <StudentDoc sid={id} fam={fam} />; }
  // fam: نوع الخطة/الورقة حسب الاختبار (x = الضرب والقسمة، pm = الجمع والطرح)
  const getPlan = (sid) => (fam === "pm" ? arithPlanData(sid) : planData(sid));
  const Plan = fam === "pm" ? ArithPlanDoc : PlanDoc, Sheet = fam === "pm" ? ArithSheetDoc : SheetDoc;
  const famTag = fam === "pm" ? ` · ${FAM_NAME.pm}` : "";
  const newQs = <Button variant="ghost" size="sm" className="bg-white/14 text-white hover:bg-white/24 hover:text-white" onClick={() => { reroll(); toast("أُنشئت أسئلة جديدة"); }}><Icon name="refresh" /> أسئلة جديدة</Button>;
  if (kind === "sheets" && db.data.classes[id]) {
    const ids = bulk.ids || classStudents(id).map((s) => s.id);
    const ds = ids.map(getPlan).filter(Boolean);
    title = `أوراق العمل${famTag} · ${n(ds.length)} طالب`; back = ["bulk", id, null, fam];
    body = ds.map((d) => <Sheet key={d.s.id + seed} d={d} />);
    extra = newQs;
  } else if ((kind === "plan" || kind === "sheet") && getPlan(id)) {
    const d = getPlan(id); back = ["student", id];
    if (kind === "plan") { title = "الخطة العلاجية" + famTag; body = <Plan d={d} />; extra = <Button variant="ghost" size="sm" className="bg-white/14 text-white hover:bg-white/24 hover:text-white" onClick={() => go("doc", id, "sheet", fam)}><Icon name="sheet" /> ورقة العمل</Button>; }
    else { title = "ورقة العمل" + famTag; body = <Sheet key={seed} d={d} />; extra = newQs; }
  } else if (!body) body = <section className="sheet"><p>لا يوجد ما يُعرض.</p></section>;
  const who = kind === "test" ? `${db.data.classes[db.data.tests[id]?.classId]?.name || ""} ${new Date(db.data.tests[id]?.date || 0).toISOString().slice(0, 10)}`
    : kind === "class" || kind === "sheets" ? db.data.classes[id]?.name : db.data.students[id]?.name;
  // تقرير الطالب وخطته وورقته: السهم ينقل لنفس الصفحة عند الطالب التالي (من اختُبر في هذا القسم فقط)
  const cid = ["student", "plan", "sheet"].includes(kind) ? db.data.students[id]?.classId : null;
  const mates = cid ? classStudents(cid).filter((s) => s.id === id || studentAgg(s.id, null, fam).done.length) : [];
  const fileName = `${title.split(" · ")[0]} - ${who || ""}`.trim();
  return (
    <>
      <header className="no-print sticky top-0 z-20 bg-band pt-[env(safe-area-inset-top)] text-white shadow-sm"><div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-4 py-3">
        <Button variant="ghost" size="icon" className="text-white hover:bg-white/15 hover:text-white" aria-label="رجوع" onClick={() => go(...back)}><Icon name="back" className="size-5" /></Button>
        <div className="min-w-0 flex-1 truncate font-display text-lg font-semibold">{cid ? `${who} · ${title}` : title}</div>{extra}
        <Button variant="ghost" size="sm" className="bg-white/14 text-white hover:bg-white/24 hover:text-white" disabled={!!prog} onClick={toggleBw} aria-pressed={bw}
          title="التبديل بين ملوّن وأبيض وأسود"><span className={"bw-dot" + (bw ? " on" : "")} aria-hidden="true" /> {bw ? "أبيض وأسود" : "ملوّن"}</Button>
        <Btn variant="ghost" size="sm" className="bg-white/14 text-white hover:bg-white/24 hover:text-white" loading={printing} disabled={!!prog} onClick={printNow}>{!printing && <Icon name="print" />} طباعة</Btn>
        <Btn variant="warm" size="sm" loading={!!prog} onClick={download}>{!prog && <Icon name="download" />} {prog ? (prog[1] > 1 ? `صفحة ${n(prog[0])} من ${n(prog[1])}…` : "نجهّز الملف…") : "تنزيل PDF"}</Btn>
        <FullscreenIcon />
      </div>{cid && <StudentNav list={mates} id={id} disabled={!!prog} onGo={(sid) => go("doc", sid, kind, fam, { replace: true })} />}
        {kind === "test" && db.data.tests[id] && <StudentNav what="اختبار" list={testMates(db.data.tests[id])} id={id} disabled={!!prog} onGo={(tid) => go("doc", tid, kind, null, { replace: true })} />}</header>
      {/* ورقة العمل في الطباعة: بدون هوامش المتصفح حتى لا يطبع الرابط والتاريخ، وكل ورقة صفحة كاملة */}
      {(kind === "sheet" || kind === "sheets") && <style>{"@page{size:A4;margin:0}"}</style>}
      <main className={"doc" + (bw ? " bw" : "")}>{body}</main>
      {prog && <div className="no-print fixed inset-0 z-50 grid place-items-center bg-background/85 backdrop-blur-sm" role="status" aria-live="polite">
        <div className="flex w-72 flex-col items-center gap-3 rounded-2xl border bg-card p-6 text-center shadow-lg">
          <Spinner className="text-primary" /><b className="font-display text-lg">نجهّز ملف PDF</b>
          {prog[1] > 0 && <><Progress value={(prog[0] / prog[1]) * 100} className="w-full" /><span className="text-sm text-muted-foreground">صفحة {n(prog[0])} من {n(prog[1])}</span></>}
        </div></div>}
    </>
  );
}
