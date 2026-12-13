/* 사주 궁합 계산 (서버·AI 없이 기기 안에서만)
   - 만세력: 연주(입춘 기준)·월주(절기 기준, 태양 황경으로 계산)·일주·시주
   - 궁합: 일간(나 자신)·일지(배우자 자리)·연지(띠)·오행 균형
   - 같은 생일을 넣으면 언제나 같은 결과 */
(function (g) {
  const STEM = ["갑","을","병","정","무","기","경","신","임","계"];
  const STEM_H = ["甲","乙","丙","丁","戊","己","庚","辛","壬","癸"];
  const BR = ["자","축","인","묘","진","사","오","미","신","유","술","해"];
  const BR_H = ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"];
  const ANIMAL = ["쥐","소","호랑이","토끼","용","뱀","말","양","원숭이","닭","개","돼지"];
  const EL = ["목","화","토","금","수"];
  const EL_H = ["木","火","土","金","水"];
  const stemEl = s => Math.floor(s / 2);               // 갑을 목, 병정 화 ...
  const BR_EL = [4,2,0,0,2,1,1,2,3,3,2,4];             // 자수 축토 인목 ...
  const gen = (a, b) => (a + 1) % 5 === b;             // a가 b를 낳음 (목→화→토→금→수→목)
  const ctl = (a, b) => (a + 2) % 5 === b;             // a가 b를 누름 (목→토, 화→금 ...)

  /* 태양 황경 (Meeus 간이식, 오차 0.01° 안팎 = 15분 정도) */
  function sunLon(jd) {
    const T = (jd - 2451545) / 36525, r = Math.PI / 180;
    const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * r;
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
    const om = (125.04 - 1934.136 * T) * r;
    return ((L0 + C - 0.00569 - 0.00478 * Math.sin(om)) % 360 + 360) % 360;
  }
  const jdn = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; };

  /* 시: 한국은 30분 늦게 잡아요 (자시 23:30~01:29) */
  const HOURS = BR.map((b, i) => { const s = (i * 120 + 1410) % 1440; const e = (s + 119) % 1440; const f = x => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`; return {i, name: `${b}시`, range: `${f(s)}~${f(e)}`, mid: (s + 60) % 1440}; });

  /* 생년월일(양력) + 시(0~11 또는 null) → 네 기둥 */
  function pillars(y, m, d, hour) {
    let mins = hour == null ? 720 : HOURS[hour].mid;
    let Y = y, M = m, D = d;
    if (hour === 0 && mins >= 1410) { const t = new Date(y, m - 1, d + 1); Y = t.getFullYear(); M = t.getMonth() + 1; D = t.getDate(); } // 23:30 이후 자시는 다음 날
    const day = jdn(Y, M, D);
    const jd = day - 0.5 + (mins - 540) / 1440;          // 한국 시각 → 세계시
    const lon = sunLon(jd);
    const mi = Math.floor(((lon - 315 + 360) % 360) / 30); // 0 = 인월(입춘부터)
    let yy = Y; if (M <= 2 && mi >= 10) yy--;               // 입춘 전이면 전해
    const ys = ((yy - 4) % 10 + 10) % 10, yb = ((yy - 4) % 12 + 12) % 12;
    const ms = ((ys % 5) * 2 + 2 + mi) % 10, mb = (mi + 2) % 12;
    const di = (day + 49) % 60, ds = di % 10, db = di % 12;
    const P = [{s: ys, b: yb}, {s: ms, b: mb}, {s: ds, b: db}];
    if (hour != null) P.push({s: ((ds % 5) * 2 + hour) % 10, b: hour});
    return P;
  }
  function elements(P) {
    const n = [0, 0, 0, 0, 0];
    for (const p of P) { n[stemEl(p.s)]++; n[BR_EL[p.b]]++; }
    return n;
  }

  /* 지지 관계 */
  const SIXHAP = [[0,1],[2,11],[3,10],[4,9],[5,8],[6,7]];
  const WONJIN = [[0,7],[1,6],[2,9],[3,8],[4,11],[5,10]];
  const has = (L, a, b) => L.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  function brRel(a, b) {
    if (a === b) return "같음";
    if (has(SIXHAP, a, b)) return "육합";
    if (a % 4 === b % 4) return "삼합";
    if ((a + 6) % 12 === b) return "충";
    if (has(WONJIN, a, b)) return "원진";
    return "평";
  }
  function stemRel(a, b) { // a: 첫째 사람 일간, b: 둘째 사람 일간
    if (Math.abs(a - b) === 5) return "합";
    const ea = stemEl(a), eb = stemEl(b);
    if (ea === eb) return "비화";
    if (gen(ea, eb)) return "a생b";
    if (gen(eb, ea)) return "b생a";
    if (ctl(ea, eb)) return "a극b";
    return "b극a";
  }

  /* ---------- 풀이 글 (미리 써 둔 글) ---------- */
  const ILGAN = [
    ["큰 나무", "곧게 위로 자라는 큰 나무예요. 책임감이 강하고 한번 마음먹으면 끝까지 가요. 연애에서는 든든하게 이끌어 주는 편이지만, 자존심을 건드리면 쉽게 굽히지 않아요."],
    ["꽃과 덩굴", "부드럽게 휘어지지만 꺾이지 않는 꽃과 덩굴이에요. 눈치가 빠르고 상대에게 잘 맞춰 줘요. 겉으로는 순해 보여도 속은 생각보다 끈질기고 현실적이에요."],
    ["태양", "모두를 비추는 태양이에요. 밝고 솔직해서 좋으면 좋다고 바로 표현해요. 연애할 때 이벤트와 표현을 아끼지 않지만, 서운한 것도 금방 얼굴에 드러나요."],
    ["촛불", "어둠 속에서 따뜻하게 빛나는 촛불이에요. 섬세하고 배려가 깊어서 상대의 작은 기분 변화도 알아차려요. 대신 마음에 담아 두는 게 많아 혼자 서운해할 때가 있어요."],
    ["큰 산", "흔들리지 않는 큰 산이에요. 믿음직하고 한결같아서 곁에 있으면 마음이 놓여요. 표현이 적고 변화를 싫어해서 무심하다는 오해를 받기도 해요."],
    ["기름진 땅", "무엇이든 길러 내는 기름진 땅이에요. 살뜰하게 챙기고 품어 주는 살림꾼 타입이에요. 걱정이 많아 생각이 길어질 때가 있지만, 그만큼 사랑을 오래 키워 가요."],
    ["단단한 바위", "단단한 바위이자 다듬기 전의 쇠예요. 의리 있고 결단이 빨라 한번 내 사람이면 끝까지 지켜요. 말이 직설적이라 의도와 다르게 차갑게 들릴 수 있어요."],
    ["빛나는 보석", "잘 다듬어진 보석이에요. 깔끔하고 감각이 좋으며 자기만의 기준이 분명해요. 섬세한 만큼 예민하고, 존중받는다고 느낄 때 가장 빛나요."],
    ["넓은 바다", "모든 것을 받아들이는 넓은 바다예요. 마음이 넓고 지혜로우며 자유를 사랑해요. 속을 다 보여 주지 않아 가끔 무슨 생각을 하는지 궁금하게 만들어요."],
    ["이슬비", "조용히 스며드는 이슬비예요. 감수성이 풍부하고 공감을 잘해서 상대의 마음을 촉촉하게 적셔 줘요. 상처도 잘 받아서 다정한 말 한마디가 큰 힘이 돼요."]
  ];
  const ONE = {
    "합": "서로에게 강하게 끌리는 천생연분형 커플",
    "a생b": "한 사람이 다른 사람을 키워 주는 커플",
    "b생a": "한 사람이 다른 사람을 키워 주는 커플",
    "비화": "친구처럼 편하고 말이 잘 통하는 커플",
    "a극b": "서로 달라서 더 끌리는 커플",
    "b극a": "서로 달라서 더 끌리는 커플"
  };
  function stemText(rel, A, B, a, b) {
    const ea = EL[stemEl(a)], eb = EL[stemEl(b)];
    switch (rel) {
      case "합": return `두 사람의 일간 ${STEM[a]}${ea}와 ${STEM[b]}${eb}는 천간합(天干合)이에요. 사주에서 서로를 가장 강하게 끌어당기는 조합으로, 처음 만났을 때부터 묘하게 편하고 익숙했다면 바로 이 기운 때문이에요. 함께 있으면 각자의 날카로운 부분이 부드러워지고, 둘이 합쳐져 새로운 힘이 생겨요.`;
      case "비화": return `두 사람은 같은 ${ea}(${EL_H[stemEl(a)]}) 기운을 타고났어요. 생각하는 방식과 웃음 포인트가 비슷해서 말하지 않아도 통하는 게 많아요. 다만 둘 다 같은 걸 고집하면 양보할 사람이 없으니, 번갈아 져 주는 연습이 필요해요.`;
      case "a생b": return `${A}님의 ${ea} 기운이 ${B}님의 ${eb} 기운을 낳아 주는 상생(相生) 관계예요. ${A}님은 ${B}님을 아끼고 키워 주는 쪽, ${B}님은 그 사랑을 받아 더 빛나는 쪽이에요. ${A}님이 지치지 않도록 ${B}님이 고마움을 자주 표현해 주면 오래 갈수록 단단해져요.`;
      case "b생a": return `${B}님의 ${eb} 기운이 ${A}님의 ${ea} 기운을 낳아 주는 상생(相生) 관계예요. ${B}님은 ${A}님을 아끼고 키워 주는 쪽, ${A}님은 그 사랑을 받아 더 빛나는 쪽이에요. ${B}님이 지치지 않도록 ${A}님이 고마움을 자주 표현해 주면 오래 갈수록 단단해져요.`;
      case "a극b": return `${A}님의 ${ea} 기운이 ${B}님의 ${eb} 기운을 다스리는 상극(相剋) 관계예요. 나쁜 뜻이 아니라, ${A}님이 이끌고 ${B}님이 따라가는 그림이 자연스럽다는 뜻이에요. 서로 다른 점이 오히려 끌림이 되지만, ${A}님이 너무 몰아붙이지 않도록 조심하면 좋아요.`;
      default: return `${B}님의 ${eb} 기운이 ${A}님의 ${ea} 기운을 다스리는 상극(相剋) 관계예요. 나쁜 뜻이 아니라, ${B}님이 이끌고 ${A}님이 따라가는 그림이 자연스럽다는 뜻이에요. 서로 다른 점이 오히려 끌림이 되지만, ${B}님이 너무 몰아붙이지 않도록 조심하면 좋아요.`;
    }
  }
  const ILJI = {
    "육합": "두 사람의 배우자 자리(일지)가 육합(六合)을 이뤄요. 궁합에서 가장 반가운 조합 중 하나로, 같이 지낼수록 생활 리듬과 취향이 자연스럽게 맞춰져요. 연애보다 함께 살 때 더 잘 맞는다는 말을 듣는 커플이에요.",
    "삼합": "두 사람의 배우자 자리(일지)가 삼합(三合)의 기운으로 이어져 있어요. 같은 목표를 향해 함께 움직일 때 힘이 커지는 관계예요. 여행 계획, 저축, 이사처럼 둘이 같이 하는 일이 있을수록 더 가까워져요.",
    "같음": "두 사람의 배우자 자리(일지)가 같은 글자예요. 생활 습관과 바라는 연애 모습이 닮아서 편안해요. 다만 닮은 만큼 같은 부분에서 같이 예민해질 수 있으니, 서로의 공간을 조금씩 남겨 두세요.",
    "충": "두 사람의 배우자 자리(일지)가 충(沖)을 이뤄요. 정반대의 기운이라 처음엔 강하게 끌리고, 부딪힐 때도 크게 부딪혀요. 싸움이 길어지지 않게 그날 안에 푸는 규칙을 정하면, 서로에게 없는 것을 채워 주는 짝이 돼요.",
    "원진": "두 사람의 배우자 자리(일지)가 원진(怨嗔) 관계예요. 이유 없이 서운한 순간이 생기기 쉬운 조합이라, 작은 서운함을 그때그때 말로 꺼내는 게 중요해요. 말로 풀기만 하면 오히려 정이 깊어지는 관계예요.",
    "평": "두 사람의 배우자 자리(일지)는 서로 부딪히지도, 강하게 묶이지도 않는 무난한 관계예요. 그만큼 노력한 만큼 그대로 쌓이는 궁합이라, 함께 만든 추억이 곧 두 사람의 힘이 돼요."
  };
  const TTI = {
    "육합": "띠끼리 육합이에요. 전통적으로 가장 좋은 띠 궁합으로 꼽혀요. 집안 어른들께 궁합 이야기가 나와도 자신 있게 말할 수 있어요.",
    "삼합": "띠끼리 삼합이에요. 함께 있으면 운이 모이는 조합이라 둘이 같이 시작한 일이 잘 풀리는 편이에요.",
    "같음": "같은 띠예요. 자라 온 시절과 감성이 비슷해서 대화가 잘 통하고 친구 같은 편안함이 있어요.",
    "충": "띠끼리 충이에요. 성격의 결이 정반대라 처음엔 낯설지만, 서로 배울 점이 가장 많은 조합이에요.",
    "원진": "띠끼리 원진이에요. 사소한 일로 토라지기 쉬우니 기념일과 약속을 잘 챙기는 것만으로도 큰 점수를 얻어요.",
    "평": "띠끼리는 무난한 관계예요. 띠보다 두 사람의 일간과 일지가 궁합을 더 크게 좌우해요."
  };
  const NEED = [ // 그 오행이 부족할 때
    "새로 시작하는 힘과 추진력을",
    "표현력과 열정을",
    "안정감과 꾸준함을",
    "결단력과 마무리하는 힘을",
    "여유와 깊이 있는 생각을"
  ];
  const DATE = [
    "숲길 산책, 식물원, 공원 피크닉처럼 초록이 가득한 곳",
    "야경 보러 가기, 캠핑 불멍, 공연이나 축제처럼 뜨겁고 밝은 곳",
    "맛집 탐방, 가벼운 등산, 집에서 같이 요리하기처럼 땅을 딛는 데이트",
    "전시회, 쇼핑, 드라이브처럼 감각을 채우는 데이트",
    "바다나 강변, 온천, 비 오는 날 카페에서 긴 대화"
  ];
  const MAKEUP = [ // 일간 오행별: 싸웠을 때 이렇게 풀어 주세요
    "자존심을 세워 주세요. \"네 말도 맞아\" 한마디가 먼저예요.",
    "바로 풀어야 해요. 미루지 말고 그날 안에 웃게 해 주세요.",
    "시간을 주세요. 재촉하지 말고, 약속을 지키는 행동으로 보여 주세요.",
    "짧고 분명하게 사과하세요. 길게 돌려 말하면 더 차가워져요.",
    "혼자 생각할 시간을 준 뒤, 다정한 메시지 하나를 보내 주세요."
  ];

  function analyze(A, B) { // A, B: {name, y, m, d, hour}
    const pa = pillars(A.y, A.m, A.d, A.hour), pb = pillars(B.y, B.m, B.d, B.hour);
    const ea = elements(pa), eb = elements(pb);
    const sa = pa[2].s, sb = pb[2].s;
    const rs = stemRel(sa, sb), rd = brRel(pa[2].b, pb[2].b), ry = brRel(pa[0].b, pb[0].b);
    let score = 75;
    score += {"합": 14, "a생b": 8, "b생a": 8, "비화": 5, "a극b": -2, "b극a": -2}[rs];
    score += {"육합": 10, "삼합": 7, "같음": 3, "평": 0, "원진": -6, "충": -8}[rd];
    score += {"육합": 5, "삼합": 4, "같음": 2, "평": 0, "원진": -3, "충": -4}[ry];
    // 오행 보완: 내게 가장 부족한 기운을 상대가 많이 가졌는지
    const lackA = ea.indexOf(Math.min(...ea)), lackB = eb.indexOf(Math.min(...eb));
    const fillA = eb[lackA] >= 2, fillB = ea[lackB] >= 2;
    score += (fillA ? 4 : 0) + (fillB ? 4 : 0);
    // 같은 커플은 늘 같은 점수, 끝자리만 살짝 다양하게
    const seed = (sa * 7 + sb * 13 + pa[2].b * 17 + pb[2].b * 19 + pa[0].b * 3 + pb[0].b * 5) % 5;
    score = Math.max(61, Math.min(98, score + seed - 2));

    let one = ONE[rs];
    if (rd === "육합" && rs !== "합") one = "함께 지낼수록 더 잘 맞는 커플";
    if (rs === "합" && rd === "육합") one = "하늘과 땅이 모두 맞는 보기 드문 커플";

    let elText;
    if (fillA && fillB) elText = `${A.name}님에게 부족한 ${EL[lackA]}(${EL_H[lackA]}) 기운은 ${B.name}님이, ${B.name}님에게 부족한 ${EL[lackB]}(${EL_H[lackB]}) 기운은 ${A.name}님이 채워 줘요. 서로의 빈자리를 메워 주는, 오행으로 보면 아주 반가운 궁합이에요.`;
    else if (fillA) elText = `${A.name}님에게 부족한 ${EL[lackA]}(${EL_H[lackA]}) 기운, 곧 ${NEED[lackA]} ${B.name}님이 넉넉하게 채워 줘요. ${A.name}님은 ${B.name}님 곁에서 더 균형 잡힌 사람이 돼요.`;
    else if (fillB) elText = `${B.name}님에게 부족한 ${EL[lackB]}(${EL_H[lackB]}) 기운, 곧 ${NEED[lackB]} ${A.name}님이 넉넉하게 채워 줘요. ${B.name}님은 ${A.name}님 곁에서 더 균형 잡힌 사람이 돼요.`;
    else elText = `두 사람 모두 ${EL[lackA]}(${EL_H[lackA]})${lackA !== lackB ? `, ${EL[lackB]}(${EL_H[lackB]})` : ""} 기운이 적은 편이에요. 둘이 함께 그 기운을 채우는 활동을 하면 관계가 더 안정돼요.`;

    const dates = [...new Set([lackA, lackB])].map(i => DATE[i]);

    // 앞으로 12달 중 두 사람 모두에게 좋은 달 (월지가 일지와 합, 둘 다 충 없음)
    const now = new Date(), good = [];
    for (let k = 0; k < 12 && good.length < 3; k++) {
      const t = new Date(now.getFullYear(), now.getMonth() + k, 15);
      const mb = pillars(t.getFullYear(), t.getMonth() + 1, 15, null)[1].b;
      const r1 = brRel(mb, pa[2].b), r2 = brRel(mb, pb[2].b);
      if (r1 === "충" || r2 === "충" || r1 === "원진" || r2 === "원진") continue;
      const pts = (r1 === "육합" ? 2 : r1 === "삼합" ? 1 : 0) + (r2 === "육합" ? 2 : r2 === "삼합" ? 1 : 0);
      if (pts >= 1) good.push({y: t.getFullYear(), m: t.getMonth() + 1, strong: pts >= 2});
    }

    const careTxt = rd === "충" || rd === "원진" || ry === "충" || ry === "원진"
      ? "두 사람 사이에는 부딪히는 기운이 하나 있어서, 감정이 상했을 때 각자 방으로 들어가 버리면 오해가 커져요. 싸움은 짧게, 화해는 그날 안에가 두 사람의 규칙이에요."
      : rs === "비화" ? "둘이 너무 닮아서 같은 순간에 같이 고집을 부리기 쉬워요. 누가 먼저 져 줄지 정해 두면 싸움이 반으로 줄어요."
      : rs === "a극b" || rs === "b극a" ? "이끄는 쪽이 정해져 있는 궁합이라, 따라가는 쪽이 지치지 않게 결정할 때 한 번씩 물어봐 주세요."
      : "큰 충돌이 없는 궁합이라 오히려 익숙함에 서로를 당연하게 여기기 쉬워요. 기념일과 고맙다는 말을 꼭 챙기세요.";

    return {
      score, one,
      people: [A, B].map((P, i) => {
        const pp = i ? pb : pa, s = pp[2].s;
        return {name: P.name, pillars: pp.map(p => ({s: STEM[p.s], sh: STEM_H[p.s], b: BR[p.b], bh: BR_H[p.b], se: stemEl(p.s), be: BR_EL[p.b]})),
          ilgan: `${STEM[s]}${EL[stemEl(s)]}(${STEM_H[s]}${EL_H[stemEl(s)]})`, ilganEl: stemEl(s), image: ILGAN[s][0], text: ILGAN[s][1],
          tti: ANIMAL[pp[0].b] + "띠", el: i ? eb : ea, hasHour: pp.length === 4, makeup: MAKEUP[stemEl(s)]};
      }),
      rel: {stem: rs, day: rd, year: ry},
      stemText: stemText(rs, A.name, B.name, sa, sb),
      dayText: ILJI[rd], ttiText: `${ANIMAL[pa[0].b]}띠와 ${ANIMAL[pb[0].b]}띠, ` + TTI[ry],
      elText, dates, good, careTxt
    };
  }

  g.Saju = {pillars, elements, analyze, HOURS, EL, EL_H, STEM, BR};
})(typeof window !== "undefined" ? window : globalThis);
