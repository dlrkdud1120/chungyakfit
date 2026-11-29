---
name: 청약핏
description: 내 가점으로 되는 단지를 근거와 함께 보여 주는 청약 성적표
colors:
  brand: "#1f4e46"
  accent: "#f4a53f"
  accent-dark: "#c47a14"
  ink: "#1c2422"
  muted: "#6b7672"
  line: "#e3e8e6"
  paper: "#f7f6f2"
  surface: "#ffffff"
  ok: "#2e9e6a"
  bad: "#d9534f"
typography:
  headline:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.33
  section:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.43
  body:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Malgun Gothic, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
rounded:
  sm: "4px"
  md: "6px"
  xl: "12px"
  full: "9999px"
spacing:
  gutter-mobile: "16px"
  gutter: "24px"
  content: "880px"
  content-narrow: "560px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.surface}"
    typography: "{typography.section}"
    rounded: "{rounded.sm}"
    padding: "10px 16px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.brand}"
    typography: "{typography.section}"
    rounded: "{rounded.sm}"
    padding: "10px 16px"
  button-small:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.brand}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  input-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  chip-filter:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  chip-filter-selected:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.surface}"
    rounded: "{rounded.full}"
---

# Design System: 청약핏

## Overview

**Creative North Star: "근거 있는 성적표"**

청약핏은 성적표처럼 읽힌다. 내 점수, 비교 대상, 판정이 한 줄에 나란히 놓이고, 판정 근거는 언제든 펼쳐 볼 수 있다. 화면은 카드를 쌓는 대신 행과 얇은 구분선으로 정리하고, 색은 판정과 행동을 가리킬 때만 쓴다. 숫자를 크게 키워 놀라게 하지 않는다. 숫자는 표 안에서 정확하게 읽혀야 한다.

밀도는 중간이다. 한 화면에 섹션은 셋까지만 두고, 나머지는 "자세히 보기"로 접는다. 청약을 처음 하는 사람이 휴대폰으로 보는 화면이므로, 한 단계 화면은 질문 하나만 묻는다(폭 560px). 따뜻한 미색 바탕 위에 짙은 초록 글씨가 기본 톤이다.

부품은 단정하지만 딱딱하지 않게, 앞으로는 조금 더 부드럽고 친근한 쪽으로 간다. 그림자, 그라데이션, 큰 카드 박스는 쓰지 않는다.

**Key Characteristics:**
- 행과 얇은 구분선(1px)으로 나누는 표 같은 화면
- 짙은 초록 하나가 글씨·버튼·제목을 이끌고, 주황은 드물게
- 판정 색 세 가지(안정 초록, 도전 주황, 어려움 빨강)는 판정에만
- 자세한 정보는 접어 두고 근거는 숨기지 않음
- 그림자 없는 평평한 화면

## Colors

짙은 숲 초록 하나와 따뜻한 주황 하나, 그리고 판정 전용 색 두 가지로 이루어진 절제된 팔레트.

### Primary
- **깊은 숲 초록** (brand): 페이지 제목, 섹션 제목, 링크, 주 버튼 배경, 선택된 칩, 강조 구분선(2px). 화면에서 가장 많이 보이는 색이자 "청약핏"의 목소리. 옅게 깔 때는 5%(눌렀을 때 행 배경), 10% 농도로 쓴다.

### Secondary
- **볕 든 주황** (accent): 점수 막대의 내 위치 점, 지도 마커, 작은 강조 바탕(10~15% 농도). 글씨로는 쓰지 않는다.
- **구운 주황** (accent-dark): 흰 바탕 위 주황 글씨용. 판정 "도전" 글씨와 주의 문구에 쓴다.

### Tertiary
- **안정 초록** (ok): 판정 "안정" 글씨와 표시 막대.
- **경고 빨강** (bad): 판정 "어려움" 글씨와 오류 문구.

### Neutral
- **먹색** (ink): 본문 글자.
- **이끼 회색** (muted): 보조 설명, 단위, 출처, 비활성 글자. 화면에서 가장 자주 쓰이는 글자색.
- **옅은 선** (line): 행 사이 구분선, 입력창·보조 버튼 테두리, 비활성 버튼 바탕.
- **미색 종이** (paper): 페이지 바탕. CLAUDE.md에서 정한 값이며 `app/globals.css`의 `--color-paper`로 쓴다(Tailwind `bg-paper`).
- **흰 면** (surface): 위 바, 메뉴 판, 팝업, 지도 위 부품, 입력창 바탕.

### Named Rules
**The 판정색은 판정에만 Rule.** ok·accent-dark·bad는 안정·도전·어려움 판정과 그 근거에만 쓴다. 장식, 제목, 일반 버튼에는 쓰지 않는다.

**The 주황은 점 하나 Rule.** accent는 한 화면에서 내 위치를 가리키는 점이나 작은 표시에만 쓴다. 넓은 면을 주황으로 채우지 않는다.

## Typography

**Body Font:** Pretendard Variable (with -apple-system, Apple SD Gothic Neo, Malgun Gothic, sans-serif)

**Character:** 한 가지 글꼴로 크기와 굵기만 바꾼다. 작고 또렷한 글자가 기본이고, 큰 글자는 페이지 제목 하나뿐이다. 한국어 줄바꿈은 단어 단위(`word-break: keep-all`)로 끊는다.

### Hierarchy
- **Headline** (700, 24px, 모바일 이상 30px): 페이지 제목. brand 색. 한 화면에 하나.
- **Section** (600, 14px): 섹션 제목. brand 색, 아래에 2px brand 선을 긋는 형태가 기본.
- **Body** (400, 14px): 행 내용, 설명 문장, 버튼 글자.
- **Label** (400, 12px): 보조 설명, 출처, 단위, 칩. 앱에서 가장 많이 쓰는 크기. 13px·11px도 표 안에서 자리 맞춤용으로 쓰인다.

### Named Rules
**The 숫자는 키우지 않는다 Rule.** 점수·가점·분양가는 본문 크기(14px) 안팎에서 굵기와 색으로만 구분한다. 숫자 열은 `tabular-nums`로 자릿수를 맞춘다.

**The "/84" 없음 Rule.** 가점 옆에 만점 표기를 붙이지 않는다.

## Layout

- **콘텐츠 폭:** 최대 880px 가운데 정렬(`Container`). 질문 하나씩 묻는 단계 화면은 560px(`Narrow`). 위 바, 제목, 섹션, 맨 아래 안내가 모두 같은 폭에 들어가 좌우 끝선이 맞는다.
- **좌우 여백:** 모바일 16px, 640px 이상 24px.
- **세로 리듬:** 본문 위아래 32px, 640px 이상 48px. 행은 위아래 12px 안팎.
- **반응형:** 640px(sm)에서 제목·여백이 커지고, 768px(md)에서 지도 부품 배치가 바뀐다. 좁은 화면에는 하단 탭 4개(홈, 지도, 가점 계산, 마이페이지)가 생긴다.
- **섹션 수:** 한 화면에 최대 3개. 나머지는 "자세히 보기"로 접는다.

## Elevation & Depth

평평하다. 화면 깊이는 그림자 대신 구분선과 흰 면/미색 바탕의 차이로 만든다. 그림자는 지도 위에 떠 있는 부품(마커, 확대 버튼, 아래에서 올라오는 시트)과 작은 말풍선처럼, 지도나 다른 내용 위에 겹쳐야 하는 경우에만 쓴다.

### Shadow Vocabulary
- **지도 위 부품** (`box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`): 지도 마커, 확대·축소 버튼.
- **아래 시트** (`box-shadow: 0 -4px 16px rgba(0,0,0,0.08)`): 지도 화면에서 올라오는 단지 정보 시트.

### Named Rules
**The 지도 위에서만 뜬다 Rule.** 일반 페이지의 행, 섹션, 버튼에는 그림자를 쓰지 않는다. 겹쳐 보여야 하는 지도 부품만 예외다.

## Shapes

모서리는 작게 둥글다. 버튼·입력창·보조 버튼은 4px, 팝업 안 버튼과 지도 부품은 6px, 아래 시트 윗모서리는 12px, 필터 칩과 작은 점은 완전한 원. 테두리는 1px line 색이 기본이고, 눌렀거나 고른 상태는 brand 색 테두리로 바뀐다.

**The 조금 더 부드럽게 Rule.** 새 부품의 방향은 "부드럽고 친근함"이다. 지금의 4px 기준을 지키되, 새로 만드는 부품은 6px(md) 쪽으로 기울여도 좋다. 다만 같은 화면 안에서 같은 종류 부품의 모서리는 하나로 맞춘다.

## Components

### Buttons
단정하고 차분하다. 누르면 색만 살짝 바뀐다.
- **Shape:** 살짝 둥근 모서리 (4px)
- **Primary:** brand 바탕에 흰 글씨, 14px 600, 위아래 10px. 단계 화면에서는 폭 전체.
- **Hover:** 바탕이 brand 90%로 옅어진다.
- **Disabled:** line 바탕에 muted 글씨.
- **Secondary:** 흰 바탕, 1px brand 테두리, brand 글씨. 누르면 brand 5% 바탕.
- **Small:** 흰 바탕, 1px line 테두리, 12px brand 글씨, 위아래 6px. 누르면 테두리가 brand로.

### Chips
- **Style:** 원형 모서리, 1px 테두리, 12px 글씨, 위아래 4px 좌우 12px.
- **State:** 고르지 않은 칩은 line 테두리에 muted 글씨, 고른 칩은 brand 바탕에 흰 글씨. 지역·판정 필터에 쓴다.

### Inputs / Fields
- **Style:** 흰 바탕, 1px line 테두리, 4px 모서리, 14px 글씨. 숫자 입력은 `tabular-nums`.
- **Focus:** 테두리가 brand로 바뀐다. 기본 외곽선은 지운다.
- **날짜:** 연·월·일을 고르는 선택창(DateWheel)이 아래에서 올라온다.

### Navigation
- **위 바:** 높이 48px, 흰 바탕, 아래 1px line. 왼쪽 메뉴 버튼, 가운데 아이콘과 이름, 오른쪽 카카오 로그인.
- **메뉴 판:** 왼쪽에서 0.2초 동안 밀려 들어온다. 항목마다 선 아이콘(1.5px), 이름, 한 줄 설명.
- **하단 탭:** 좁은 화면에서만, 네 칸.

### 행 목록 (Signature)
청약핏 화면의 기본 단위. 왼쪽에 이름(필요하면 80×60px 썸네일), 오른쪽에 숫자나 판정, 아래 1px line 구분선. 누를 수 있는 행은 눌렀을 때 brand 5% 바탕.

### 자세히 보기 (Fold)
아래 1px line이 있는 행 모양 버튼. brand 14px 글씨와 오른쪽 꺾쇠 아이콘, 펼치면 "자세히 접기"로 바뀌고 꺾쇠가 뒤집힌다.

### 점수 위치 막대 (Signature)
가로 막대 위에 비교 대상의 최저·평균 위치와 내 점수(accent 점)를 찍는다. 처음 나타날 때 0.6초 동안 왼쪽부터 자란다. 동작 줄이기 설정이면 바로 최종 모습.

## Do's and Don'ts

### Do:
- **Do** 섹션을 행과 1px line 구분선으로 나눈다.
- **Do** 섹션 제목은 brand 14px 600에 2px brand 밑줄로 쓴다.
- **Do** 판정 옆에는 근거(사례 수, 최저·평균)를 "자세히 보기"로 붙인다.
- **Do** 데이터가 없으면 "데이터 없음"이라고 쓰거나 그 줄을 숨긴다.
- **Do** 움직임은 0.2~0.25초 ease-out으로 짧게, `prefers-reduced-motion`이면 끈다.

### Don't:
- **Don't** 큰 카드 박스로 섹션을 감싸지 않는다.
- **Don't** 점수나 가격 숫자를 크게 키워 강조하지 않는다.
- **Don't** 가점 옆에 "/84"를 쓰지 않는다.
- **Don't** 판정 색(초록·주황·빨강)을 판정이 아닌 곳에 쓰지 않는다.
- **Don't** 일반 페이지 부품에 그림자를 쓰지 않는다.
- **Don't** 한 화면에 섹션을 셋보다 많이 펼쳐 두지 않는다.
