// ---------------------------------------------------------------------------
// api/geoid : Vercel 서버리스 함수 — EGM2008 지오이드고 실시간 조회 프록시
//  브라우저에서 직접 GeoidEval CGI를 부르면 CORS로 막히므로 서버에서 대신 호출.
//  실패 시 502를 반환하고, 프런트엔드는 내장 격자로 폴백한다.
//  요청 예: /api/geoid?lat=35.16&lon=126.85
// ---------------------------------------------------------------------------
export default async function handler(req, res) {
  const { lat, lon } = req.query || {};
  const la = parseFloat(lat), lo = parseFloat(lon);

  if (!Number.isFinite(la) || !Number.isFinite(lo) ||
      la < -90 || la > 90 || lo < -180 || lo > 180) {
    res.status(400).json({ ok: false, error: "위도(-90~90)·경도(-180~180)를 확인하세요." });
    return;
  }

  const url = `https://geographiclib.sourceforge.io/cgi-bin/GeoidEval?input=${la}+${lo}`;
  try {
    const r = await fetch(url, { headers: { "User-Agent": "earth-data-validation/1.0" } });
    if (!r.ok) throw new Error("upstream " + r.status);
    const html = await r.text();
    // 응답에서 EGM2008 값 파싱: "EGM2008" 다음의 실수
    const m = html.match(/EGM2008[^0-9\-]*(-?\d+\.\d+)/i);
    if (!m) throw new Error("parse failed");
    res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate");
    res.status(200).json({
      ok: true, latitude: la, longitude: lo,
      geoid_height: parseFloat(m[1]), model: "EGM2008", unit: "m",
      source: "GeographicLib GeoidEval (live)"
    });
  } catch (e) {
    res.status(502).json({ ok: false, error: "실시간 지오이드 서비스에 연결 실패: " + e.message });
  }
}
