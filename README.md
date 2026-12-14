# Twin Suns / ツイン・サンズ

[日本語](#これは何か) ・ [English](#twin-suns-1)

---

# Twin Suns

## これは何か

二つの恒星と一つの惑星を、ブラウザでリアルタイムに動かします。
惑星の環境は二つの恒星の位置で決まり、文明は発展したり滅びたりします。
ユーザーは恒星を動かして、結末が変わるのを見ることができます。

## 動かし方

```bash
node tools/serve.mjs
```

→ `http://localhost:8080`

- `?mock=cycle|stable|night|burn|giant` を付けると、物理を使わないダミーデータで動きます（表示の確認用）
- 何も付けない場合は、実際の物理シミュレーションで動きます

## メンバーと担当

| 名前 | 担当 | フォルダ |
|---|---|---|
| Yushiro Motoki (1Y23F140) | 描画システム（シーン、恒星、惑星、大気、シェーダ） | `src/render/` |
| Yuho Takasugi (5126E017) | UI（画面構成、パネル、操作、文言） | `src/ui/` |
| Mingrui Gu (5126F036) | 文明シミュレーション（分類、外観、住民） | `src/civilization/` |
| Zhisong Liu (5126FG20) | 物理シミュレーション | `src/sim/` |

## フォルダ構成

```
index.html            土台だけ（canvas と空の div）
styles.css            全体の見た目
src/main.js           組み立て
src/sim/              物理
src/render/           描画
src/ui/               画面
src/civilization/     文明
src/mock/             ダミーデータ
docs/                 契約と手順
tools/serve.mjs       ローカルサーバー
```

## 変更するとき

他の人のフォルダを触る必要があるときは、LINE グループで一言共有してください。

## ドキュメント

| ファイル | 内容 |
|---|---|
| `docs/CONTRACT.md` | 状態の形、フォルダの持ち主 |
| `docs/PUSH.md` | GitHub への上げ方 |

---

# Twin Suns

## What this is

Two suns and one planet, simulated in real time in the browser.
Where the suns are decides the planet's climate, and a civilisation grows or
collapses with it. The user can move either sun and watch the outcome change.

## How to run

```bash
node tools/serve.mjs
```

→ `http://localhost:8080`

- `?mock=cycle|stable|night|burn|giant` runs on placeholder data, with no physics (for checking the visuals)
- with no query string, the real simulation runs

## Team and responsibilities

| Name | Responsible for | Folder |
|---|---|---|
| Yushiro Motoki (1Y23F140) | rendering system: scene, stars, planet, atmosphere, shaders | `src/render/` |
| Yuho Takasugi (5126E017) | interface: layout, panels, controls, text | `src/ui/` |
| Mingrui Gu (5126F036) | civilisation simulation: classification, appearance, inhabitants | `src/civilization/` |
| Zhisong Liu (5126FG20) | physics simulation | `src/sim/` |

## Project layout

```
index.html            shell only (a canvas and two empty divs)
styles.css            global look
src/main.js           assembly
src/sim/              physics
src/render/           rendering
src/ui/               interface
src/civilization/     civilisation
src/mock/             placeholder data
docs/                 contract and procedures
tools/serve.mjs       local server
```

## When you change something

If you need to touch someone else's folder, say so in the LINE group first so
everyone knows.

## Documents

| File | Contents |
|---|---|
| `docs/CONTRACT.md` | the shape of the two objects, and who owns what |
| `docs/PUSH.md` | how to push to GitHub |
