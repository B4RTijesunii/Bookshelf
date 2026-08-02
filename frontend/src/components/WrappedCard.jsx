import { useRef, useState, useEffect } from "react";
import { toPng } from "html-to-image";
import { X, Download, Share2, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../lib/api.js";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const GENRE_COLORS = [
  "#FBBF24",
  "#34D399",
  "#60A5FA",
  "#F472B6",
  "#A78BFA",
  "#FB923C",
];

export default function WrappedCard({ summary, year, busiestDay, onClose }) {
  const cardRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [slide, setSlide] = useState(0);
  const [extra, setExtra] = useState(null); // { insight, goal, pace, streak }

  useEffect(() => {
    async function loadExtras() {
      const [insightsRes, goalRes, streakRes] = await Promise.allSettled([
        api.ai.insights(year),
        api.goals.get(year),
        api.stats.streak(),
      ]);
      setExtra({
        insight:
          insightsRes.status === "fulfilled" ? insightsRes.value.insight : null,
        goal: goalRes.status === "fulfilled" ? goalRes.value : null,
        streak:
          streakRes.status === "fulfilled" ? streakRes.value.currentStreak : 0,
      });
    }
    loadExtras();
  }, [year]);

  const topGenreEntries = Object.entries(summary.genreCounts).sort(
    (a, b) => b[1] - a[1],
  );
  const topGenre = topGenreEntries[0]?.[0];
  const periodLabel = summary.month
    ? MONTH_NAMES[summary.month - 1]
    : summary.year;
  const topBook = summary.topBooks?.[0];

  const slides = buildSlides({
    summary,
    extra,
    periodLabel,
    topGenre,
    topGenreEntries,
    topBook,
    busiestDay,
  });

  function goNext() {
    setSlide((s) => Math.min(s + 1, slides.length - 1));
  }
  function goPrev() {
    setSlide((s) => Math.max(s - 1, 0));
  }

  async function generateImageBlob() {
    const dataUrl = await toPng(cardRef.current, { pixelRatio: 2 });
    const res = await fetch(dataUrl);
    return { blob: await res.blob(), dataUrl };
  }

  async function handleShare() {
    setBusy(true);
    try {
      const { blob, dataUrl } = await generateImageBlob();
      const file = new File([blob], "b4r-library-wrapped.png", {
        type: "image/png",
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "My reading wrapped",
          text: `My ${periodLabel} in books, from B4R Library`,
        });
      } else {
        const link = document.createElement("a");
        link.download = "b4r-library-wrapped.png";
        link.href = dataUrl;
        link.click();
      }
    } catch (err) {
      if (err.name !== "AbortError") console.error("Share failed:", err);
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload() {
    setBusy(true);
    try {
      const { dataUrl } = await generateImageBlob();
      const link = document.createElement("a");
      link.download = "b4r-library-wrapped.png";
      link.href = dataUrl;
      link.click();
    } catch {
      // Canvas export can fail on some browsers/extensions — fail quietly.
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative py-8 flex items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={goPrev}
          disabled={slide === 0}
          className="hidden sm:inline-flex text-white/80 hover:text-white disabled:opacity-20"
        >
          <ChevronLeft size={26} />
        </button>

        <div>
          <button
            onClick={onClose}
            className="absolute -top-2 right-0 text-white/80 hover:text-white z-10"
            aria-label="Close"
          >
            <X size={22} />
          </button>

          {/* The card itself — this exact node is what gets captured as an image */}
          <div
            ref={cardRef}
            className="w-[min(88vw,360px)] aspect-[9/13] rounded-2xl overflow-hidden p-6 sm:p-8 flex flex-col"
            style={{
              background: slides[slide].gradient,
              fontFamily: "sans-serif",
            }}
          >
            {slides[slide].content}
          </div>

          {/* Dots */}
          <div className="flex justify-center gap-1.5 mt-4">
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={() => setSlide(i)}
                className={`h-1.5 rounded-full transition-all ${i === slide ? "w-5 bg-white" : "w-1.5 bg-white/40"}`}
              />
            ))}
          </div>

          <div className="flex gap-2 mt-4">
            <button
              onClick={handleShare}
              disabled={busy}
              className="flex items-center gap-1.5 justify-center flex-1 bg-white text-ink text-sm px-4 py-2.5 rounded-lg font-medium disabled:opacity-50"
            >
              <Share2 size={14} />
              {busy ? "..." : "Share"}
            </button>
            <button
              onClick={handleDownload}
              disabled={busy}
              className="flex items-center gap-1.5 justify-center px-4 py-2.5 rounded-lg border border-white/30 text-white text-sm font-medium disabled:opacity-50"
            >
              <Download size={14} />
            </button>
          </div>
        </div>

        <button
          onClick={goNext}
          disabled={slide === slides.length - 1}
          className="hidden sm:inline-flex text-white/80 hover:text-white disabled:opacity-20"
        >
          <ChevronRight size={26} />
        </button>
      </div>
    </div>
  );
}

// --- slide content builders --------------------------------------------

function buildSlides({
  summary,
  extra,
  periodLabel,
  topGenre,
  topGenreEntries,
  topBook,
  busiestDay,
}) {
  const slides = [];

  // 1. Intro / hero
  slides.push({
    gradient: "linear-gradient(155deg, #E31C79 0%, #7C3AED 55%, #1F3B57 100%)",
    content: (
      <>
        <Eyebrow text="B4R Library" />
        <BigTitle>
          My {periodLabel}
          <br />
          in books
        </BigTitle>
        <div style={{ display: "flex", gap: 14, marginTop: 8 }}>
          <MiniStat value={summary.booksRead} label="books" />
          <MiniStat
            value={summary.totalPagesRead.toLocaleString()}
            label="pages"
          />
          {summary.avgRating && (
            <MiniStat value={`${summary.avgRating}★`} label="avg rating" />
          )}
        </div>
        <Spacer />
        <Footer />
      </>
    ),
  });

  // 2. Reading personality (AI insight)
  slides.push({
    gradient: "linear-gradient(155deg, #7C3AED 0%, #4C2A8F 55%, #E31C79 100%)",
    content: (
      <>
        <Eyebrow text="Your reading personality" />
        <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
          <p
            style={{
              fontFamily: "Georgia, serif",
              color: "white",
              fontSize: 19,
              lineHeight: 1.5,
              fontWeight: 600,
            }}
          >
            {extra?.insight ||
              "Keep reading to unlock your personality insight..."}
          </p>
        </div>
        <Footer />
      </>
    ),
  });

  // 1.5 Book collage — a scrapbook-style grid of every book read this
  // period with its rating, adapted from the Fable-style "monthly wrap"
  // format: title treatment via a bold italic serif (not a webfont — an
  // actual script font risks not finishing loading before html-to-image
  // captures the card, which would silently break the exported image).
  if (summary.books?.length > 0) {
    slides.push({
      gradient:
        "linear-gradient(165deg, #FBE4EC 0%, #F5D4E6 50%, #E8C5F0 100%)",
      content: (
        <>
          <p
            style={{
              fontFamily: "Georgia, serif",
              fontStyle: "italic",
              fontWeight: 700,
              color: "#7A2E5C",
              fontSize: 36,
              textAlign: "center",
              margin: "6px 0 18px",
            }}
          >
            {periodLabel}
          </p>
          <div style={{ flex: 1, overflow: "hidden" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 8,
              }}
            >
              {summary.books.slice(0, 9).map((b, i) => (
                <CollageCover key={i} book={b} />
              ))}
            </div>
          </div>
          {summary.books.length > 9 && (
            <p
              style={{
                color: "#7A2E5C",
                fontSize: 11,
                textAlign: "center",
                marginTop: 8,
                opacity: 0.75,
              }}
            >
              +{summary.books.length - 9} more
            </p>
          )}
          <p
            style={{
              color: "#7A2E5C",
              fontSize: 10,
              textAlign: "center",
              marginTop: 14,
              opacity: 0.6,
            }}
          >
            b4rlibrary.app
          </p>
        </>
      ),
    });
  }

  // 3. Top book
  if (topBook) {
    slides.push({
      gradient:
        "linear-gradient(155deg, #1F3B57 0%, #4C2A8F 55%, #E31C79 100%)",
      content: (
        <>
          <Eyebrow
            text={`Your #1 book this ${summary.month ? "month" : "year"}`}
          />
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
            }}
          >
            <BigCover book={topBook} />
            <div style={{ textAlign: "center" }}>
              <p
                style={{
                  fontFamily: "Georgia, serif",
                  color: "white",
                  fontWeight: 700,
                  fontSize: 20,
                }}
              >
                {topBook.title}
              </p>
              <p
                style={{
                  color: "rgba(255,255,255,0.7)",
                  fontSize: 13,
                  marginTop: 4,
                }}
              >
                {topBook.author}
              </p>
              {topBook.rating && (
                <p style={{ color: "#FBBF24", fontSize: 16, marginTop: 8 }}>
                  {"★".repeat(topBook.rating)}
                </p>
              )}
            </div>
          </div>
          <Footer />
        </>
      ),
    });
  }

  // 3.5 Author spotlight
  if (summary.mostReadAuthor && summary.mostReadAuthor.count > 0) {
    slides.push({
      gradient:
        "linear-gradient(155deg, #4C2A8F 0%, #E31C79 55%, #FB923C 100%)",
      content: (
        <>
          <Eyebrow text="Author of the season" />
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              gap: 10,
            }}
          >
            <p style={{ color: "rgba(255,255,255,0.75)", fontSize: 14 }}>
              You kept coming back to
            </p>
            <p
              style={{
                fontFamily: "Georgia, serif",
                color: "white",
                fontWeight: 700,
                fontSize: 30,
                lineHeight: 1.2,
              }}
            >
              {summary.mostReadAuthor.author}
            </p>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 13 }}>
              {summary.mostReadAuthor.count} book
              {summary.mostReadAuthor.count === 1 ? "" : "s"} this{" "}
              {summary.month ? "month" : "year"}
            </p>
          </div>
          <Footer />
        </>
      ),
    });
  }

  // 4. Fun facts
  slides.push({
    gradient: "linear-gradient(155deg, #FB923C 0%, #E31C79 55%, #7C3AED 100%)",
    content: (
      <>
        <Eyebrow text="Fun facts" />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
            marginTop: 10,
          }}
        >
          {summary.fastestRead && (
            <FactRow
              label="Devoured fastest"
              value={`${summary.fastestRead.title}`}
              sub={`${summary.fastestRead.days} day${summary.fastestRead.days === 1 ? "" : "s"}`}
            />
          )}
          {summary.longestBook && (
            <FactRow
              label="Biggest read"
              value={summary.longestBook.title}
              sub={`${summary.longestBook.pageCount} pages`}
            />
          )}
          {busiestDay && (
            <FactRow
              label="Busiest reading day"
              value={new Date(busiestDay.date).toLocaleDateString(undefined, {
                month: "long",
                day: "numeric",
              })}
              sub={`${busiestDay.pagesRead} pages in one day`}
            />
          )}
        </div>
        <Spacer />
        <Footer />
      </>
    ),
  });

  // 5. Genre mix
  if (topGenreEntries.length > 0) {
    const total = topGenreEntries.reduce((sum, [, c]) => sum + c, 0);
    slides.push({
      gradient:
        "linear-gradient(155deg, #E31C79 0%, #A78BFA 55%, #1F3B57 100%)",
      content: (
        <>
          <Eyebrow text="Your genre mix" />
          <BigTitle small>Mostly {topGenre}</BigTitle>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              marginTop: 12,
            }}
          >
            {topGenreEntries.slice(0, 5).map(([name, count], i) => {
              const pct = Math.round((count / total) * 100);
              return (
                <div key={name}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 12,
                      color: "white",
                      marginBottom: 3,
                    }}
                  >
                    <span>{name}</span>
                    <span>{pct}%</span>
                  </div>
                  <div
                    style={{
                      height: 8,
                      borderRadius: 4,
                      background: "rgba(255,255,255,0.2)",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${pct}%`,
                        background: GENRE_COLORS[i % GENRE_COLORS.length],
                        borderRadius: 4,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <Spacer />
          <Footer />
        </>
      ),
    });
  }

  // 6. Pace & streak
  slides.push({
    gradient: "linear-gradient(155deg, #1F3B57 0%, #2E4A2E 55%, #E31C79 100%)",
    content: (
      <>
        <Eyebrow text="Your year at a glance" />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 22,
            marginTop: 16,
          }}
        >
          {extra?.goal?.goal && (
            <div>
              <p
                style={{
                  fontFamily: "Georgia, serif",
                  color: "white",
                  fontWeight: 700,
                  fontSize: 26,
                }}
              >
                {extra.goal.booksCompleted} / {extra.goal.goal.targetBooks}
              </p>
              <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 12 }}>
                books toward your goal —{" "}
                {extra.goal.pace?.status === "ahead"
                  ? "ahead of pace 🎉"
                  : extra.goal.pace?.status === "behind"
                    ? "keep going"
                    : "right on pace"}
              </p>
            </div>
          )}
          <div>
            <p
              style={{
                fontFamily: "Georgia, serif",
                color: "white",
                fontWeight: 700,
                fontSize: 26,
              }}
            >
              🔥 {extra?.streak ?? 0} day{extra?.streak === 1 ? "" : "s"}
            </p>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 12 }}>
              current reading streak
            </p>
          </div>
        </div>
        <Spacer />
        <Footer />
      </>
    ),
  });

  // 7. Closing
  slides.push({
    gradient: "linear-gradient(155deg, #E31C79 0%, #7C3AED 55%, #1F3B57 100%)",
    content: (
      <>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
          }}
        >
          <p
            style={{
              fontFamily: "Georgia, serif",
              color: "white",
              fontWeight: 700,
              fontSize: 24,
              marginBottom: 8,
            }}
          >
            That's a wrap.
          </p>
          <p style={{ color: "rgba(255,255,255,0.75)", fontSize: 13 }}>
            See you next {summary.month ? "month" : "year"}.
          </p>
        </div>
        <Footer />
      </>
    ),
  });

  return slides;
}

// --- shared slide primitives --------------------------------------------

function Eyebrow({ text }) {
  return (
    <p
      style={{
        color: "rgba(255,255,255,0.75)",
        fontSize: 11,
        letterSpacing: 2.5,
        textTransform: "uppercase",
      }}
    >
      {text}
    </p>
  );
}

function BigTitle({ children, small }) {
  return (
    <h2
      style={{
        fontFamily: "Georgia, serif",
        color: "white",
        fontSize: small ? 24 : 28,
        fontWeight: 700,
        lineHeight: 1.15,
        margin: "10px 0 0",
      }}
    >
      {children}
    </h2>
  );
}

function MiniStat({ value, label }) {
  return (
    <div>
      <p
        style={{
          fontFamily: "Georgia, serif",
          color: "white",
          fontWeight: 700,
          fontSize: 22,
          lineHeight: 1.1,
        }}
      >
        {value}
      </p>
      <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 11 }}>{label}</p>
    </div>
  );
}

function FactRow({ label, value, sub }) {
  return (
    <div>
      <p
        style={{
          color: "rgba(255,255,255,0.6)",
          fontSize: 10,
          letterSpacing: 1,
          textTransform: "uppercase",
          marginBottom: 3,
        }}
      >
        {label}
      </p>
      <p
        style={{
          fontFamily: "Georgia, serif",
          color: "white",
          fontWeight: 700,
          fontSize: 15,
          lineHeight: 1.3,
        }}
      >
        {value}
      </p>
      <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 12 }}>{sub}</p>
    </div>
  );
}

function CollageCover({ book }) {
  const src =
    book.coverUrl ||
    (book.isbn
      ? `https://covers.openlibrary.org/b/isbn/${book.isbn}-M.jpg`
      : null);
  return (
    <div
      style={{
        position: "relative",
        aspectRatio: "2 / 3",
        borderRadius: 8,
        overflow: "hidden",
        background: "rgba(122,46,92,0.15)",
        boxShadow: "0 4px 10px rgba(0,0,0,0.15)",
      }}
    >
      {src && (
        <img
          src={src}
          alt=""
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
          onError={(e) => (e.target.style.display = "none")}
        />
      )}
      {book.rating && (
        <div
          style={{
            position: "absolute",
            bottom: 4,
            left: 4,
            right: 4,
            background: "rgba(0,0,0,0.6)",
            borderRadius: 999,
            padding: "2px 6px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 3,
          }}
        >
          <span style={{ color: "#FBBF24", fontSize: 10 }}>★</span>
          <span style={{ color: "white", fontSize: 10, fontWeight: 700 }}>
            {book.rating}.0
          </span>
        </div>
      )}
    </div>
  );
}

function BigCover({ book }) {
  const src =
    book.coverUrl ||
    (book.isbn
      ? `https://covers.openlibrary.org/b/isbn/${book.isbn}-M.jpg`
      : null);
  return (
    <div
      style={{
        width: 110,
        height: 158,
        borderRadius: 6,
        background: "rgba(255,255,255,0.15)",
        overflow: "hidden",
        boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
      }}
    >
      {src && (
        <img
          src={src}
          alt=""
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
          onError={(e) => (e.target.style.display = "none")}
        />
      )}
    </div>
  );
}

function Spacer() {
  return <div style={{ flex: 1 }} />;
}

function Footer() {
  return (
    <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 10, marginTop: 16 }}>
      b4rlibrary.app
    </p>
  );
}
