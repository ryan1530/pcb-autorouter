(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 브랜드·버전·다운로드 주소 */
  $$("[data-brand]").forEach(e => (e.textContent = SITE.brand));
  $$("[data-version]").forEach(e => (e.textContent = SITE.version));
  $$("[data-download]").forEach(e => (e.href = SITE.downloadUrl));

  /* 언어 */
  I18N.init();

  /* 네비게이션 */
  const nav = $("#nav");
  const onScrollNav = () => nav.classList.toggle("scrolled", scrollY > 24);
  onScrollNav(); addEventListener("scroll", onScrollNav, { passive: true });

  /* 스크롤 등장 */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12, rootMargin: "0px 0px -6% 0px" });
  $$(".reveal").forEach(el => io.observe(el));

  /* 문장 단어별 하이라이트 (스크롤 연동) */
  const st = $("#statement");
  let words = [];
  function splitWords() {
    const text = st.textContent.trim();
    st.innerHTML = text.split(/\s+/).map(w => `<span class="w">${w}</span>`).join(" ");
    words = $$(".w", st); paintWords();
  }
  function paintWords() {
    if (!words.length) return;
    if (reduced) { words.forEach(w => w.classList.add("on")); return; }
    const r = st.getBoundingClientRect(), vh = innerHeight;
    const p = Math.min(1, Math.max(0, (vh * .85 - r.top) / (r.height + vh * .35)));
    const n = Math.round(p * words.length);
    words.forEach((w, i) => w.classList.toggle("on", i < n));
  }
  splitWords();
  document.addEventListener("langchange", () => {
    // i18n이 textContent를 되돌려 놓은 뒤 다시 쪼갭니다.
    splitWords();
  });
  addEventListener("scroll", paintWords, { passive: true });
  addEventListener("resize", paintWords);

  /* 패럴랙스 (히어로 영상 · 디테일 사진) */
  const par = [
    { el: $('[data-parallax="hero"]'), amt: .18, base: "scale(1.06)" },
    { el: $('[data-parallax="detail"]'), amt: .08, base: "" }
  ].filter(p => p.el);
  let ticking = false;
  function parallax() {
    ticking = false;
    par.forEach(p => {
      const r = p.el.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      const c = (r.top + r.height / 2 - innerHeight / 2);
      p.el.style.transform = `translate3d(0, ${(-c * p.amt).toFixed(1)}px, 0) ${p.base}`;
    });
  }
  if (!reduced) addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(parallax); } }, { passive: true });

  /* 영상: 화면에 있을 때만 재생 */
  const vio = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting && !reduced) v.play().catch(() => {}); else v.pause();
  }), { threshold: .05 });
  $$("video").forEach(v => vio.observe(v));
  if (reduced) $$("video").forEach(v => v.removeAttribute("autoplay"));

  /* 시연 */
  RouterDemo.init();
})();
