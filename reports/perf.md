# 성능 감사 보고서 (agent/perf)

## 살펴본 파일

- `AGENTS.md`, `next.config.ts`, `package.json`
- `src/app/layout.tsx`, `src/app/globals.css`, `src/app/not-found.tsx`
- `src/app/blog/[slug]/page.tsx`
- `src/lib/fonts.ts`, `src/lib/posts.ts`, `src/lib/features.ts`
- `src/components/post-header.tsx`, `post-card.tsx`, `adjacent-posts.tsx`, `related-posts.tsx`, `prose.tsx`, `table-of-contents.tsx`, `books-content.tsx`, `project-card.tsx`
- `src/components/features/giscus-comments.tsx`, `mdx-image.tsx`, `reading-progress.tsx`, `view-count.tsx`, `affiliate-disclosure.tsx`
- `node_modules/next/dist/docs/` 중 `image.md`, `font.md` (Next 16 API 확인용)
- 빌드 결과물: `.next/server/app/blog/*.html|*.rsc`, `.next/static/chunks/*`

> 측정 메모: 이 환경에서는 (1) `node_modules`가 심링크라 Turbopack이 루트 밖을 가리킨다며 실패하고, (2) `fonts.googleapis.com`이 차단되어 `Geist_Mono` 다운로드가 실패해 그대로는 `next build`가 되지 않습니다. 측정할 때만 `turbopack.root`와 mono 폰트를 임시로 바꿔 빌드했고, 이 임시 변경은 **커밋 전에 되돌렸습니다** (커밋에 포함되지 않음).

## 발견한 점

| 심각도 | 항목 | 내용 |
| --- | --- | --- |
| **높음** | 글 상세 페이지 RSC 페이로드 비대 | `PostHeader`/`AdjacentPosts`/`RelatedPosts`는 클라이언트 컴포넌트인데 `Post` 객체 전체를 props로 받습니다. 여기에는 원문(`content`)과 컴파일된 MDX(`mdx`)가 들어 있어서 현재 글 + 이전/다음 + 관련 글 최대 3개, 즉 **페이지마다 글 본문이 최대 6번 더** HTML 인라인 RSC와 `.rsc`에 직렬화되고 있었습니다. 측정 결과 `hello-world.rsc`에 `"mdx":"` 문자열이 5번 나왔습니다. |
| 중간 | 폰트 프리로드 약 1.16MB | `nanumSquare` 3개 굵기(각 약 380KB woff2)가 `preload: true`로 **모든 페이지에서** 높은 우선순위로 받아집니다. 한글 폰트라 서브셋을 나누지 않아 용량이 큽니다. `display: swap` + 시스템 한글 폴백이 있어서 프리로드를 줄여도 텍스트는 바로 보입니다. |
| 중간 | 폰트 굵기 매핑 주석 불일치 | 주석은 400/700이라고 하는데 실제로는 `cBd`(Bold)→500, `dEb`(ExtraBold)→700으로 매핑되어 있습니다. `font-semibold`(600)는 700(ExtraBold) 파일을 씁니다. 디자인 의도를 확인해야 하는 부분입니다. |
| 낮음 | `next/image` `priority` 지원 중단 | Next 16에서 `priority`는 deprecated이고 `preload`로 바뀌었습니다(`post-header.tsx` 커버). |
| 낮음 | `/books` 표지 `sizes` 없음 | 너비 `width={652}` 이미지가 최대 240px 칸에 표시되는데 `sizes`가 없어서 srcset이 1x/2x(750w/1920w)로만 만들어집니다. 레티나에서는 240px 칸에 1920w 이미지를 받게 됩니다. |
| 낮음 | Giscus 재마운트 | `data-loading="lazy"`로 지연 로드하는 것은 적절합니다. 다만 테마나 언어가 바뀔 때마다 iframe을 지우고 `client.js`를 다시 주입합니다. `postMessage({ giscus: { setConfig } })`로 바꾸면 다시 로드하지 않아도 됩니다. |
| 낮음 | `images.remotePatterns: hostname "**"` | 모든 외부 호스트를 이미지 최적화 대상으로 허용합니다. 최적화 서버가 남용되면 비용과 캐시 부담이 생길 수 있으므로 실제로 쓰는 도메인만 허용하는 것이 좋습니다. |
| 정보 | `"use client"` 경계 | 클라이언트 컴포넌트가 27개로 많지만 대부분 `useLocale()`(localStorage 기반 KO/EN 전환) 때문입니다. AGENTS.md 규칙("i18n-bound UI는 client")에 맞고, 서버로 옮기려면 i18n 구조를 바꿔야 합니다. `Prose`/`MDXContent`는 `react-server` 엔트리를 써서 서버에서 렌더링되므로 문제없습니다. |
| 정보 | `allPosts` 클라이언트 유출 여부 | 클라이언트 컴포넌트가 `@/lib/posts`에서 `formatDate`를 가져오지만, 빌드한 클라이언트 청크를 검사해 보니 글 데이터(슬러그 등)는 들어 있지 않았습니다. 트리 셰이킹으로 제거된 것입니다. 다만 이 동작에 기대고 있는 구조라서 나중에 `formatDate`를 순수 유틸 모듈로 분리하는 것을 권장합니다. |
| 정보 | 정적 생성 | `/blog/[slug]`는 `generateStaticParams`로 SSG(●)되고, 나머지 라우트는 모두 Static(○)입니다. 동적 API 사용은 없습니다. |
| 정보 | CSS | 전체 CSS 청크는 약 47KB(비압축)로, Tailwind v4 + 토큰 + prose 스타일을 생각하면 정상 범위입니다. |

## 수정한 내용

### `src/app/blog/[slug]/page.tsx`
- `withoutBody()` 헬퍼를 추가해서, 클라이언트 컴포넌트에 넘기는 `Post` 객체의 `content`/`mdx`를 빈 문자열로 바꿨습니다. 타입은 `Post` 그대로라 컴포넌트는 고치지 않았습니다. 클라이언트 컴포넌트는 두 필드를 읽지 않습니다.
- 본문 렌더링(`<Prose code={post.mdx} />`)에는 원본 `post`를 그대로 씁니다.
- 측정 결과(빌드 산출물 크기, 비압축):

| 페이지 | HTML 전 → 후 | `.rsc` 전 → 후 |
| --- | --- | --- |
| `hello-world` | 142,790 → 54,840 B (−62%) | 103,128 → 22,679 B (−78%) |
| `300k-in-5-days-day-1` | 276,357 → 119,106 B (−57%) | — |
| `300k-in-5-days-day-2` | 202,995 → 91,341 B (−55%) | — |
| `accessibility-is-quality` | 183,428 → 82,346 B (−55%) | — |

### `src/components/post-header.tsx`
- 커버 이미지의 deprecated `priority`를 Next 16의 `preload`로 바꿨습니다. 동작은 같습니다(LCP 후보 이미지를 `<head>`에서 프리로드).

### `src/components/books-content.tsx`
- 표지 `<Image>`에 `sizes="240px"`를 추가했습니다. srcset이 32w~3840w 전체로 만들어져서 브라우저가 256w/384w/640w처럼 칸 크기에 맞는 파일을 고릅니다. 겉보기는 바뀌지 않습니다.

## 손대지 않은 것과 이유

- **폰트 프리로드(1.16MB)**: `preload`는 패밀리 단위 옵션이라 Regular만 골라서 프리로드할 수 없습니다. 굵기별로 패밀리를 나누면 CSS를 다시 짜야 하고, `preload: false`로 바꾸면 웹폰트가 늦게 적용되어 FOUT가 눈에 띄게 길어질 수 있습니다(시각적 변화). 디자인/UX 판단이 필요해서 제안으로만 남깁니다. 1순위는 한글 서브셋 분할(unicode-range)이나 가변 폰트 하나로 통합하는 것, 차선책은 500 굵기 제거 검토입니다.
- **폰트 굵기 매핑**: 디자인 의도를 확인해야 해서 그대로 뒀습니다.
- **Giscus `setConfig` 전환**: 동작이 바뀌는 리팩터링이고, env가 없는 이 환경에서는 실제로 확인할 수 없습니다.
- **`remotePatterns` 축소**: 외부 커버 URL을 쓰는 글이 깨질 수 있어서 작성자가 확인한 뒤 바꾸는 편이 안전합니다.
- **`"use client"` 축소 / `formatDate` 분리**: 수정 파일 수 제한(~3개)이 있고, 현재는 실제로 유출되지 않음을 확인했으므로 후속 과제로 남깁니다.
- **빌드 환경 문제**(Google Fonts 의존, 심링크 node_modules): 배포 환경(Vercel)에서는 문제가 아니라서 설정을 바꾸지 않았습니다. 다만 Geist Mono를 `next/font/local`로 셀프 호스팅하면 오프라인/폐쇄망 빌드도 가능해집니다.

## 린트 결과

- `npx eslint .` → **에러 0, 경고 0** (exit code 0).
- 참고: `next build`는 위에서 설명한 임시 설정으로만 성공했습니다(41개 페이지 정적 생성). 저장소 설정 그대로 빌드하는 것은 이 샌드박스의 네트워크/심링크 제약 때문에 확인하지 못했습니다.
