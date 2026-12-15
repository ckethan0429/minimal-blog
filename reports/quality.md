# 코드 품질 점검 보고서 (agent/quality)

## 살펴본 파일

- 설정: `tsconfig.json`, `eslint.config.mjs`, `package.json`, `next.config.ts`, `content-collections.ts`, `AGENTS.md`
- 라이브러리: `src/lib/posts.ts`, `projects.ts`, `toc.ts`, `utils.ts`, `site.ts`, `seo.ts`, `features.ts`, `i18n.ts`
- 라우트: `src/app/blog/[slug]/page.tsx`, `blog/[slug]/opengraph-image.tsx`, `opengraph-image.tsx`, `twitter-image.tsx`, `not-found.tsx`, `feed.xml/route.ts`, `sitemap.ts`, `books/page.tsx`
- 컴포넌트: `header.tsx`, `locale-provider.tsx`, `json-ld.tsx`, `container.tsx`, `ui/container.tsx`, `ui/index.ts`, `features/blog-filters.tsx`
- 그 외 파일은 grep으로 확인: `any` 사용, `eslint-disable`/`@ts-` 억제 주석, 하드코딩된 문자열과 색상, 미사용 export

## 발견한 점

| 심각도 | 항목 | 위치 | 내용 |
| --- | --- | --- | --- |
| 중 | XSS 방어 누락 | `src/components/json-ld.tsx` | `JSON.stringify` 결과를 `<script>`에 그대로 넣고 있었음. 제목에 `</script>`가 들어가면 태그 밖으로 빠져나갈 수 있음. Next 16 문서(`02-guides/json-ld.md`)는 `<`를 `<`로 치환하라고 권장함. 콘텐츠는 작성자가 직접 관리하므로 실제 위험은 낮음 → **수정함** |
| 중 | 접근성: 토글 상태 미노출 | `features/blog-filters.tsx` | 태그 필터 버튼이 선택 상태를 색으로만 표시함. 스크린리더에는 `aria-pressed`가 없어 상태가 전달되지 않음 → **수정함** |
| 중 | i18n 하드코딩 | `features/blog-filters.tsx` | sr-only 라벨 `"Search posts"`와 `aria-label="Filter by tag"`가 영어로 고정되어 있어 KO 화면에서도 영어로 읽힘 → **수정함** |
| 하 | 중복 로직 | `features/blog-filters.tsx` | 태그 칩 className 문자열이 두 군데에 그대로 복사되어 있었음 → **헬퍼로 합침** |
| 하 | i18n 하드코딩 (클라이언트 외) | `reading-progress.tsx`(`"Reading progress"`), `mdx-heading.tsx`(`"Link to this section"`), `mdx-image.tsx`(`"Image preview"`), `post-card.tsx`(`"Tags"`), `blog/[slug]/page.tsx`(브레드크럼 `"Breadcrumb"`, `"Blog"`, JSON-LD `"Home"`/`"Blog"`, `"Post not found"`) | 남아 있는 영어 고정 문자열. 일부는 서버 컴포넌트라 `useLocale()`을 쓸 수 없음 |
| 하 | 코드 중복 | `src/app/twitter-image.tsx` ↔ `src/app/opengraph-image.tsx` | 두 파일 내용이 완전히 같음(62줄). OG 이미지 3개가 배경색·패딩 등 스타일 상수도 반복함 |
| 하 | 중복 로직 | `src/lib/posts.ts` | `{ "@type": "Person", name, url }` 객체가 3번 반복됨. 날짜 내림차순 정렬 비교식도 2번 반복됨 |
| 하 | URL 생성 방식 혼용 | `feed.xml/route.ts`, `sitemap.ts` | `${siteConfig.url}${post.url}`를 직접 이어 붙임. 다른 곳은 `absoluteUrl()`을 씀. 결과는 같지만(둘 다 `NEXT_PUBLIC_SITE_URL` 사용) `absoluteUrl()`만 끝 슬래시를 정리함 |
| 하 | SEO 언어 값 불일치 | `posts.ts` `buildArticleJsonLd` (`inLanguage: "en-US"`), `feed.xml` (`<language>en-us</language>`) | 글은 대부분 한국어인데 영어로 고정되어 있음. SEO 담당 영역과 겹쳐서 보고만 함 |
| 하 | 사용하지 않는 코드 | `src/components/container.tsx`(@deprecated 재export), `src/components/ui/index.ts`(barrel), `site.ts`의 `footerLinks`(@deprecated), `features.ts`의 `isFeatureEnabled`, `projects.ts`의 `getProjectBySlug` | 저장소 안에서 import하는 곳이 없음 |
| 하 | 불필요한 필터 | `feed.xml/route.ts`, `sitemap.ts` | `getPublishedPosts()`가 이미 운영 환경에서 초안을 빼는데 `.filter(!draft)`를 한 번 더 함. 개발 환경에서 초안을 피드에서 빼려는 의도라면 이 필터가 필요함 |
| 정보 | TypeScript | 전체 | `strict: true`. 명시적 `any`, `as any`, `@ts-ignore`는 없음. 억제 주석은 `mdx-image.tsx`의 `no-img-element` 하나뿐이고 이유가 있는 사용임 |
| 정보 | 에러 처리 | `blog/[slug]/page.tsx`, `opengraph-image.tsx` | 없는 slug는 `notFound()`로 처리하고 `generateMetadata`도 noindex로 대응함. `params`는 Next 16 방식대로 `await`함. `projects.ts`는 JSON을 런타임에 검증함 |
| 정보 | 대비 토큰 | `globals.css` | `--muted-foreground` 대비가 라이트 모드 #5c5c5c/#fafafa 약 6.4:1, 다크 모드 #a3a3a3/#0a0a0a 약 8:1로 둘 다 WCAG AA를 충족함 |
| 정보 | 타입체크 전제 | `.content-collections/` | 생성 파일이 없으면 `tsc`가 `content-collections` 모듈을 찾지 못해 8개 오류가 남. 빌드(또는 Content Collections 빌더)를 먼저 돌려야 함 |

## 수정한 내용

### `src/components/json-ld.tsx`
- `serializeJsonLd()`를 추가해 `JSON.stringify(data).replace(/</g, "\\u003c")`로 직렬화함. 출력 JSON의 의미는 바뀌지 않음.

### `src/components/features/blog-filters.tsx`
- "전체"와 각 태그 버튼에 `aria-pressed`를 추가함.
- 검색 sr-only 라벨은 `t.common.searchPosts`, 태그 목록 `aria-label`은 `t.common.filterByTag`로 바꿈.
- 중복된 칩 className을 `tagChipClass(selected)` 헬퍼로 합침. 적용되는 클래스는 이전과 같아서 화면은 바뀌지 않음.

### `src/lib/i18n.ts`
- `common.filterByTag` 키를 추가함. 타입 정의와 ko(`"태그로 필터"`), en(`"Filter by tag"`)에 모두 넣음.

## 손대지 않은 것과 이유

- **twitter-image/opengraph-image 중복**: 재export로 합칠 수 있지만, Next 메타데이터 이미지 파일에서 `alt`/`size`/`contentType`를 재export했을 때의 동작은 빌드로 확인해야 함. 병렬 작업 중이라 `next build`는 돌리지 않았고 변경 파일 수 제한도 있어 보류함.
- **남은 하드코딩 문자열**(reading-progress, mdx-heading, mdx-image, post-card, 브레드크럼): 고칠 파일이 4~5개 늘어남. 브레드크럼은 서버 컴포넌트라 클라이언트 래퍼 같은 구조 변경이 필요해서 다음 작업으로 넘김.
- **미사용 export와 deprecated 파일 삭제**: 공개 API처럼 쓰이는 파일이라(AGENTS.md에도 `@/components/ui` 사용을 권장함) 삭제는 소유자가 판단할 일로 봄.
- **`inLanguage`/RSS `<language>` 값**: SEO 담당 영역과 겹치고, 글마다 언어가 다르므로 frontmatter 필드를 추가할지 정해야 함.
- **posts.ts Person 객체 중복과 feed/sitemap URL 생성 통일**: 효과가 작고 다른 에이전트(SEO/성능)가 고칠 가능성이 높은 파일이라 충돌을 피함.
- **blog-filters의 `aria-live`가 목록 전체를 감쌈**: 필터를 바꿀 때마다 목록 전체가 다시 읽힐 수 있음. 결과 개수만 알리는 영역으로 바꾸려면 새 문구가 필요하고 UI 구조도 바뀌어서 보고만 함.

## 린트/타입체크 결과

- `npx eslint .` → 오류 0, 경고 0 (exit 0). 수정 전후 같음.
- `npx tsc --noEmit` → 오류 0 (exit 0). Content Collections 생성 파일(`.content-collections/`, gitignore 대상)을 만든 뒤 실행함. 생성 전에는 수정 전에도 `content-collections` 모듈을 찾지 못해 8개 오류가 났음. 이번 수정 때문에 생긴 오류는 없음.
- `next build`는 실행하지 않음 (병렬 에이전트 환경).
