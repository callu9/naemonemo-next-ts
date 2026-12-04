# naemonemo-next-ts 

⬛⬜내모네모 (내 모든 네모 속 세상)⬜⬛ 쇼핑몰 웹앱 프로젝트입니다.

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).


## Goals 💡

- Atomic Design Pattern 적용<br />
  (Foundation -> Atomic -> Component -> Template -> Page)

## Updates 📝

- 250124 프로젝트 생성
- 250206 App Router 사용 변경
- 250219 Zustand 도입

## Folder Structure 📁

```
src/

+-- app/ (Next.js App Router)
|   +-- (route)/
|   |   +-- cart/
|   |   +-- products/
|   +-- api/ (Route Handlers)
|   +-- layout.tsx
|   +-- page.tsx
+-- assets/
|   +-- font/
|   +-- icon/ (.svg files for icon)
|   +-- background/

+-- foundation/ (definitions of design attributes and values)
|   +-- layout.ts : align, padding, margin, corner radius
|   +-- color.ts : color palette, color theme (surface/text/bcart/icon/divider)
|   +-- icon.ts : icon size, icon name
|   +-- spacing.ts : spacing sizes (px)
|   +-- typography.ts : font size, font weight, line height

+-- atom/ (default & smallest UI Component)
|   +-- Container.tsx (body container for aligning with grid or flex)
|   +-- Icon.tsx
|   +-- ImageBox.tsx
|   +-- Text.tsx

+-- component/ (reusable UI Components having atoms combined)
|   +-- SlideItem.tsx
|   +-- ...
|   +-- common/
|   |   +-- Button.tsx
|   |   +-- Header.tsx
|   +-- main/
|   |   +-- Card.tsx
|   |   +-- Gate.tsx
|   |   +-- ProductListItem.tsx
|   +-- product/
|   |   +-- ProductItem.tsx
|   |   +-- OptionSelector.tsx
|   +-- cart/
|   |   +-- OrderProductItem.tsx
|   |   +-- OrderButton.tsx

+-- template/ (UI Componets for specific context)
|   +-- Slides.tsx
|   +-- ...
|   +-- product/
|   |   +-- RecommendList.tsx
|   +-- cart/
|   |   +-- CartList.tsx
|   |   +-- RecommendArea.tsx
|   |   +-- PixidBottom.tsx

```

## Convention

### 1) Naming Conventions 📝

- file, page, component name: PascalCase
- folder name, route path: nocase
- variable, function: camelCase
- constant variable: SCREAMING_SNAKE_CASE
- html tag properties (ex. className, id etc.): skewer-case

#### ❗️주의

- 화면 파일명이 길어지는 경우 최대 35자, 영단어 5개까지로 제한.
- 상세조회 화면 파일은 Detail, 신규등록/수정 화면 파일은 Form으로 끝나는 이름으로 사용.

#### 📚 참고

[**Airbnb JavaScript Style Guide**](https://github.com/airbnb/javascript)

```
1. Avoid single letter names. Be descriptive with your naming.
  1-1. Also, Avoid Mental Mapping.

2. Use camelCase when naming objects, functions, and instances.

3. Use PascalCase only when naming constructors or classes. (also file name)

...
```

### 2) Commit Messages 💬

| 태그         | 설명                                                                         |
| ------------ | ---------------------------------------------------------------------------- |
| `feat: `     | 기능 추가                                                                    |
| `fix: `      | 버그를 고친 경우 🛠                                                           |
| `refactor: ` | 프로덕션 코드 리팩토링                                                       |
| `comment: `  | 필요한 주석 추가 및 변경 💬                                                  |
| `chore: `    | 빌드 태스트 업데이트, 패키지 매니저를 설정하는 경우(프로덕션 코드 변경 X) ⚙️ |
| `docs: `     | 문서를 수정한 경우 📝                                                        |
| `style: `    | CSS 등 사용자 UI 디자인 변경 🎨                                              |
| `rename: `   | 파일 혹은 폴더명을 수정하거나 옮기는 작업만인 경우 ✍️                        |
| `remove: `   | 파일을 삭제하는 작업만 수행한 경우 🗑️                                        |

## Getting Started 🚀

This project uses [Next.js App Router](https://nextjs.org/docs/app) with TypeScript, React, Sass, and Zustand.

**Node.js 설치 필수**

```
npm install
```

## Quick Start 🚀

### 1. clone project & install modules

```
git clone https://github.com/callu9/naemonemo-next-ts.git
npm install
```

### 2. run the development server

```
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

### 데모 장바구니 저장

브라우저 세션마다 새 장바구니에 데모 상품 3개를 담습니다. 서버는 장바구니 내용이 처음 바뀔 때 세션 쿠키에 해당하는 파일을 `.data/cart-sessions/`에 만들어 상품 번호와 수량을 저장합니다. 응답을 만들 때는 카탈로그에서 이름, 기준 가격, 쿠폰 가능 여부를 조회하며 피드에서 담은 상품에도 같은 값을 적용합니다.

`npm run dev` 또는 `npm run start`로 한 개의 Node.js 서버를 실행합니다. 배포 서버에서는 `CART_SESSION_DIR`을 서비스 계정만 접근할 수 있는 영속 디스크 디렉터리로 지정하세요. 첫 세션 발급 시 한 번 생성되는 `.session-key`도 이 디렉터리에 보존합니다. 브라우저 세션 종료 후 남은 장바구니 파일은 운영 환경의 보존 기간에 맞춰 정리합니다. 여러 인스턴스로 배포하려면 세션별 변경을 원자적으로 처리하는 공유 저장소가 필요합니다.

`GET /api/cart`는 상품 목록을, `GET /api/cart?type=count`는 상품 종류 수를 반환합니다. `PUT /api/cart`는 JSON의 양의 정수 `productNo`와 1~999의 정수 `count`를 받습니다. `DELETE /api/cart?productNo=…`는 하나 이상의 상품 번호를 받습니다. 조회·변경·삭제 성공은 `200`, 잘못된 입력은 `400`, 카탈로그에 없는 상품은 `404`, JSON 이외의 수정 요청은 `415`입니다.

### 데모 가격 정책

상품 카드는 카탈로그 기준가와 쿠폰 사용 가능 여부를 표시합니다. 장바구니에서 쿠폰 사용이 가능한 상품은 10% 또는 10,000원 쿠폰 중 하나를 선택할 수 있으며, 처음에는 쿠폰이 적용되지 않습니다.

상품 행의 기준가에 수량을 곱합니다. 정률 쿠폰은 그 금액에 할인율을 적용하고 원 단위로 반올림합니다. 정액 쿠폰은 수량에 관계없이 상품 행마다 한 번 적용합니다. 할인액은 상품 행 금액까지만 적용합니다. 선택한 상품의 금액과 할인액을 각각 합산하고 무료 배송을 적용해 장바구니와 데모 주문 확인에 같은 합계를 표시합니다. 상품과 쿠폰 선택은 장바구니 화면에서 유지합니다.

You can start editing the home page by modifying `src/app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to optimize the Noto Sans KR font used by the app.
