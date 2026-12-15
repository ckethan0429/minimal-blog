# SEO 점검 보고서 (agent/seo)

## 살펴본 파일

- 메타데이터: `src/app/layout.tsx`, `src/lib/seo.ts`, `src/lib/site.ts`, `src/lib/utils.ts`
- 페이지: `src/app/page.tsx`, `src/app/blog/page.tsx`, `src/app/blog/[slug]/page.tsx`, `src/app/projects/page.tsx`, `src/app/about/page.tsx`, `src/app/books/page.tsx`, `src/app/not-found.tsx`
- OG/Twitter 이미지: `src/app/opengraph-image.tsx`, `src/app/twitter-image.tsx`, `src/app/blog/[slug]/opengraph-image.tsx`
- 크롤링/피드: `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/feed.xml/route.ts`
- 구조화 데이터: `src/components/json-ld.tsx`, `src/lib/posts.ts`(`buildArticleJsonLd`, `buildBlogJsonLd`), `src/lib/projects.ts`
- 헤딩/alt: `src/components/ui/heading.tsx`, `post-header.tsx`, `home-content.tsx`, `post-card.tsx`, `project-card.tsx`, `books-content.tsx`, `features/mdx-image.tsx`, `mdx-components.tsx`, `content/blog/*.mdx`
- Next 16 동작 확인: `node_modules/next/dist/docs/01-app/02-guides/json-ld.md`, `node_modules/next/dist/lib/metadata/resolve-metadata.js`, `node_modules/next/dist/build/webpack/loaders/next-app-loader/index.js`

## 발견한 점

| 심각도 | 항목 | 내용 |
| --- | --- | --- |
| **High** | og:image 누락 | `/blog`, `/about`, `/projects`, `/books`에 og:image·twitter:image가 출력되지 않음. Next는 페이지 레벨 `openGraph` 객체로 상위 값을 통째로 덮어쓰고, `opengraph-image.tsx` 같은 이미지 파일은 해당 폴더 세그먼트(및 같은 폴더의 page)에만 붙음. `buildPageMetadata`가 이미지 없는 `openGraph`를 반환하므로 하위 폴더 페이지에서는 루트 OG 이미지가 사라짐. `/`와 `/blog/[slug]`는 같은 폴더에 이미지 파일이 있어 정상. |
| **High** | 사이트 URL 폴백 | `NEXT_PUBLIC_SITE_URL` 미설정 시 canonical·sitemap·OG URL이 모두 `https://example.com`이 됨. 배포 환경 변수 설정에 전적으로 의존함. |
| Medium | JSON-LD 이스케이프 | `JsonLd`가 `JSON.stringify` 결과를 그대로 `<script>`에 주입. 글 제목/설명에 `</script>`가 들어가면 스크립트가 깨짐. Next 공식 가이드는 `<`를 `<`로 치환하라고 권장. |
| Medium | 글 언어 표기 | `BlogPosting.inLanguage`가 `"en-US"`로 고정. 14개 글 중 다수가 한국어. |
| Medium | `<html lang>` / hreflang | `htmlLang`이 `"en"`으로 고정되고 KO/EN 전환은 클라이언트에서만 일어남. 같은 URL이 두 언어 UI를 함께 제공하므로 hreflang은 붙일 수 없는 구조(언어별 URL이 없음). 크롤러는 한국어 글도 `lang="en"`으로 봄. |
| Low | OG locale 불일치 | 기본 OG locale은 `ko_KR`인데 html lang·RSS `<language>`는 `en`. 페이지 메타 설명은 영어 위주. |
| Low | sitemap lastModified | 정적 라우트에 `new Date()`를 넣어 빌드할 때마다 바뀜. 글 목록의 `!post.draft` 필터는 `getPublishedPosts`와 겹침(무해). |
| Low | robots `host` | 스킴이 포함된 전체 URL. Google은 `host`를 무시하므로 영향은 거의 없음. |
| Low | 중복 마크업 | 글 페이지에 microdata(`itemScope`)와 JSON-LD `BlogPosting`이 함께 있음. 충돌은 없지만 중복. |
| Low | `twitter.creator` 빈 문자열 | `siteConfig.author.twitter`가 `""`. 계정이 생기면 채워야 함. |
| Low | `/books` 구조화 데이터 없음 | 전자책 목록에 `Book`/`ItemList` JSON-LD가 없음. |
| OK | 헤딩 구조 | 각 페이지에 `h1`이 하나씩만 있음(`PageHeader`/`PostHeader`/홈 hero). 본문에 보이는 `# ...` 줄은 모두 코드 블록 안의 주석임. |
| OK | alt 텍스트 | 커버 이미지는 제목이 바로 옆에 있어 `alt=""`(장식용) 처리했고, 프로젝트/책 이미지에는 의미 있는 alt가 있으며, MDX 이미지는 작성자 alt를 그대로 전달함. |
| OK | canonical / robots / RSS | 페이지별 canonical이 있고 루트 레이아웃에는 전역 canonical이 없음. 초안은 sitemap/RSS/목록에서 빠지고 `noIndex` 처리됨. |

## 수정한 내용

### `src/lib/seo.ts`
- `DEFAULT_OG_IMAGE`(루트 `opengraph-image` 라우트, 1200×630)를 추가함.
- `buildPageMetadata`에서 `type === "website"`이고 `images`가 없으면 이 기본 이미지를 넣음. 이 이미지는 Twitter 카드에도 그대로 들어감.
- 글(`type: "article"`)은 건드리지 않았으므로 `blog/[slug]/opengraph-image.tsx`나 커버 이미지가 계속 적용됨. 홈(`/`)은 기존과 같은 이미지를 해시 없는 URL로 참조함.

### `src/components/json-ld.tsx`
- `JSON.stringify(data).replace(/</g, "\\u003c")`로 Next 공식 가이드의 권장 방식을 적용함. 파싱 결과는 이전과 같음.

### `src/lib/posts.ts`
- `detectPostLanguage()`를 추가함. 제목/설명에 한글이 있으면 `ko-KR`, 없으면 `en-US`로 판단함.
- `buildArticleJsonLd`의 `inLanguage`가 이 함수를 쓰도록 바꿈.

화면 디자인 변경 없음. 의존성 추가 없음.

## 손대지 않은 것과 이유

- **example.com 폴백**: Vercel 환경 변수(`VERCEL_PROJECT_PRODUCTION_URL`)로 폴백하면 `site.ts`와 `utils.ts`를 함께 고쳐야 하고, 배포 정책과도 관련됨. 수정 범위(파일 3개)를 넘으므로 보고만 함. 배포 시 `NEXT_PUBLIC_SITE_URL` 설정을 반드시 확인해야 함.
- **html lang / hreflang**: 언어별 URL(`/ko`, `/en`)이 없는 구조여서 hreflang을 붙일 수 없음. 루트 `lang`은 locale 초기화 스크립트와 연결되어 있음. 글마다 `<article lang>`을 지정하는 방안은 4번째 파일 수정이 필요하므로 제안만 함.
- **RSS `<language>`, OG locale 통일**: 사이트의 기본 언어를 정하는 제품 결정이 먼저 필요함.
- **sitemap lastModified, robots host, microdata 중복, books JSON-LD**: 영향이 작아 이번 범위에서는 제외함.
- **루트 `twitter-image.tsx`**: `opengraph-image.tsx`와 내용이 같아 중복이지만, 삭제해도 얻는 이득이 없어 그대로 둠.

## 린트 결과

- `npx eslint .` → 오류·경고 0건 (exit 0)
- `npx tsc --noEmit` → 오류 0건 (exit 0)
- `npm run build`는 이 샌드박스에서 실행할 수 없었음. Turbopack은 `node_modules` 심볼릭 링크가 파일시스템 루트 밖을 가리킨다는 오류로 실패했고, webpack 빌드는 Google Fonts(Geist Mono)를 가져오지 못해 실패함. 둘 다 환경 문제이며 코드 변경과는 관계없음. 실제 환경에서 빌드한 뒤 `/blog`의 `<meta property="og:image">`가 나오는지 확인하길 권장함.
