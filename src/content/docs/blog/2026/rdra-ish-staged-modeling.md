---
title: RDRA-ishを分かったことから段階的にモデルにする
description: 店舗補充を題材にした段階的なモデリング手順。コマンド出力つきで、PRDのロバストネス図とDD向けのシーケンスやERを示す。
summary: "A how-to of staged RDRA-ish modeling on the store-restock sample. Model only the current stage, review it as a diagram, read the next question from next, check a partial model, and repair it from a counterexample. The PRD figures include an ICONIX-style robustness diagram, and the design-doc figures include sequence, ER, information, and state, shown from the command output. Experimental TypeScript domain types and conformance traces are included. Commands ran on rdra-ish 3.0.0 at 3b92f04f."
tags: [rdra-ish, modeling, how-to]
---

<!-- textlint-disable ja-technical-writing/no-mix-dearu-desumasu -->

## 要旨

<!-- derived-from #手順はいまの段階だけを足す -->
<!-- derived-from #骨格だけでも図になる -->
<!-- derived-from #次の問いが出る -->
<!-- derived-from #分かったところを検査する -->
<!-- derived-from #体験を到達状態で見る -->
<!-- derived-from #不変条件と突き合わせて直す -->
<!-- derived-from #文書の材料を出す -->
<!-- derived-from #試験的に型と検査を出す -->

店舗の補充予定を題材に、RDRA-ishの使い方を1つの業務で追います。手順は `rdra-ish-write` の段階表に沿っています。`rdra-ish-buc-create` も同じ表を見ます。コマンドは僕の手元の `rdra-ish 3.0.0` で実行しました。コミットは `3b92f04f` です。

この進め方で得られるものは、次のとおりです。

1. 分かったことだけをモデルにできて、その場の図でレビューできます。
2. 次に決めることが、ギャップと問いとして出ます。
3. 未完成のモデルでも、分かったところまで `check` できます。
4. 到達した状態と不変条件を突き合わせます。食い違えば、反例を見て直せます。
5. PRDにはロバストネス図などが出ます。DDにはシーケンス、ER、状態、情報の各図と、DDLや規則の表が出ます。
6. 試験的に、ドメインの型と、それを検査するトレースが出ます。

ファイル一式は [店舗補充管理の例](/projects/rdra-ish/examples/store-restock/) にあります。この記事には写さず、どのコマンドで何が見えるかだけを追います。

図はコマンドが出すMermaidを、読みやすいように描き直したSVGです。ノード、辺、ラベルは出力から変えていません。出力そのものは、各図の下の折りたたみに置きました。

## 追う範囲

<!-- derived-from ../../projects/rdra-ish/incremental-modeling.md#サンプル -->

サンプルは `samples/incremental-order` です。段階ごとにディレクトリが分かれ、各段階は独立した `src/` を持ちます。BUCは `BucStoreRestock`（Maintain Store Restock）です。業務は `StoreOperations` です。

```text
samples/incremental-order/step-0-scope/src
samples/incremental-order/step-1-buc-skeleton/src
...
samples/incremental-order/step-7-business-rules/src
```

サンプルの木は次のURLです。

https://github.com/manji-0/rdra-ish-dsl/tree/3b92f04f/samples/incremental-order

段階の定義は [段階的モデリング](/projects/rdra-ish/incremental-modeling/) にあります。サイトのページが指すコミットは `169cdf3` です。出力を取り直したコミットは `3b92f04f` です。

## 手順はいまの段階だけを足す

<!-- derived-from ../../projects/rdra-ish/incremental-modeling.md#原則 -->
<!-- derived-from ../../projects/rdra-ish/incremental-modeling.md#stage一覧 -->
<!-- constrained-by ../../projects/rdra-ish/incremental-modeling.md#現在のstageを調べる -->

スキルは、要求を段階に分けて、その段階が足すものだけを書きます。共有の語彙は `shared/` へ置きます。BUCの流れは `buc/` へ置きます。先の段階に出てくる列、API、状態は、要求がまだ言っていなければ書きません。

`rdra-ish-write` の段階表は、`rdra-ish next` が印字する段階と同じです。必須は0から6までです。7Aから7Cは任意で、規則が要るときだけ足します。

| 段階 | 主な問い | 足すもの |
| --- | --- | --- |
| 0 Scope sketch | どの業務か | `business`、`buc`、`belongs` |
| 1 BUC skeleton | 誰が価値を得るか | `performs`、`usecase`、`contains` |
| 2 Screens | 何を見て何をするか | `screen`、`displays` |
| 3 Data touchpoints | どのデータに触るか | 粗い `entity`、CRUD、`shows` |
| 4 API and access boundary | どのAPIと権限を通るか | `api`、`system`、`permission`、`medium` |
| 5 Entity structure | どんな構造か | 列、`relate` |
| 6 Lifecycle | どの状態へ届くか | `transitions`、`sets` |
| 7A / 7B / 7C | 何が同時に成り立つか | `forbidden`、`invariant` など |

1段階進めたら `next` を再実行します。ゲートが `[x]` でも、次へ進むかはレビューの判断です。`[!]` は、触っているエンティティに `check` のerrorがある印です。

このサンプルが段階ごとに足したものは、次のとおりです。

| 段階 | 足したもの |
| --- | --- |
| 0 | 業務 `StoreOperations` と、BUCの `belongs` |
| 1 | アクター `OpsStaff` と、日付変更・組織変更のユースケース |
| 2 | 画面 `StoreMaintenanceScreen` |
| 3 | `Store` と `Organization` への読み書き |
| 4 | 管理API、システム、権限 `StoreMaintenanceWrite`、媒体 `OpsConsole` |
| 5 | 列と、店舗から組織への `N:1` |
| 6 | 補充状態の遷移と、次回補充日の `sets`。遮断のユースケースもここ |
| 7A / 7B | 遮断中は日付を持たない、予定中は日付がある |

## 骨格だけでも図になる

段階0のBUCファイルは、所属だけです。

```rdra
module buc.store_restock

import shared.biz

buc BucStoreRestock "Maintain Store Restock"
  description "Keep restock dates and store organization assignments operationally correct."

belongs(BucStoreRestock, StoreOperations)
```

`next` はこれを段階0と判定して、次の段階の問いを出します。

```text
BucStoreRestock "Maintain Store Restock": stage 0 Scope sketch
  [x] 0  Scope sketch             belongs to StoreOperations
  [ ] 1  BUC skeleton             0 use cases, 0 `performs` / `triggers` starting them

Next: stage 1 BUC skeleton
  Who gets value from each BUC?
  Gaps:
    - buc BucStoreRestock: add `performs(Actor, BucStoreRestock)`, ...
    - buc BucStoreRestock: add a `usecase` and `contains(...)`, ...
  Ask:
    - Who initiates or receives value from this BUC?
    - What user-visible actions compose the BUC?
    - Are any use cases triggered by a system event rather than a human actor?
```

段階1では、運用担当と2つのユースケースを足します。画面とエンティティは、まだありません。ここでRDRAの図を出すと、分かっている層だけが描かれます。

```bash
rdra-ish diagram step-1-buc-skeleton/src --kind rdra --format mermaid --buc BucStoreRestock
```

```diagram-design rdra-ish-staged-rdra-step1
```

<details>
<summary>コマンドの出力（Mermaid）</summary>

```text
%% rdra-ish diagram=rdra scope=buc:BucStoreRestock
%% layers: value=システム価値 environment=システム外部環境 boundary=システム境界
%% kinds: actor business buc usecase
%% omitted: (none)
flowchart LR
  subgraph layer_value["システム価値"]
    actor__OpsStaff(["Operations Staff"]):::actor
  end
  subgraph layer_environment["システム外部環境"]
    business__StoreOperations[\"Store Operations"/]:::business
    buc__BucStoreRestock["Maintain Store Restock"]:::buc
  end
  subgraph layer_boundary["システム境界"]
    usecase__ChangeNextRestockDate("Change Next Restock Date"):::usecase
    usecase__ChangeStoreParentOrganization("Change Store Parent Organization"):::usecase
  end
  actor__OpsStaff -.-> buc__BucStoreRestock
  buc__BucStoreRestock --> business__StoreOperations
  buc__BucStoreRestock --> usecase__ChangeNextRestockDate
  buc__BucStoreRestock --> usecase__ChangeStoreParentOrganization
  classDef actor fill:#ffe3e3,stroke:#c92a2a,color:#000;
  classDef business fill:#d3f9d8,stroke:#2b8a3e,color:#000;
  classDef buc fill:#d3f9d8,stroke:#2b8a3e,color:#000;
  classDef usecase fill:#d0ebff,stroke:#1864ab,color:#000;
```

</details>

出力のヘッダには `model=` も入ります。値は `src` の絶対パスなので、ここだけ外しています。辺は出力のままです。

出力の先頭コメントが、レビューの範囲を示します。`scope` は `buc:BucStoreRestock` で、描いた種類はアクター、業務、BUC、ユースケースです。後の段階の層が図に無いのは、モデルへまだ書いていないからです。出力の実体はMermaidのテキストなので、段階ごとの差分を取ってレビューできます。

## 次の問いが出る

同じ段階1で再実行すると、段階1は満たされています。次に開くのは段階2です。ギャップには、ユースケースの名前が出ます。

```text
Next: stage 2 Screens
  What does the actor see and do in each use case?
  Gaps:
    - usecase ChangeNextRestockDate: add `displays(ChangeNextRestockDate, Screen)` ...
    - usecase ChangeStoreParentOrganization: add `displays(...)` ...
  Ask:
    - Which screen does the actor work on in each use case?
    - Which screen leads to which, and through which use case?
    - Which items on a screen does the actor enter or check, and which does the system fill in?
```

ここで決めるのは画面です。列やAPIは、まだ問われません。`lint` の `stage-readiness` も同じ判定をinfoで出します。このモデルでは `BucStoreRestock stage 1 (next 2)` でした。coverage scoreは `68/100` でした。点数はモデルの大きさで割った準備度の目安で、検査の合否ではありません。

段階4は、段階0の時点で既に `[x]` です。理由の行は `no use case invokes an API` で、呼ぶAPIが無いので条件を満たしている、という意味です。APIを足したあとの段階6では、表示が `2/2 invoked APIs belong to a system` に変わります。印の意味は、そのときモデルにある証拠を読めば分かります。

## 分かったところを検査する

段階0はユースケースが0個です。それでも `check` は通ります。

```text
bounds: 1 instance per entity, Int 0..5; no state cap per cone, memory 4GiB; entities a check does not read are unbounded
OK: no errors within 1 instance per entity, Int 0..5
```

未完成であることはerrorになりません。errorは、そのモデルを信じられない印です。warningとinfoは、レビューの手がかりです。上の境界は、エンティティあたり1インスタンス、整数0から5、メモリ4GiBです。`OK` は、この境界の中でerrorが無いという主張です。

段階6まで必須のゲートが揃うと、`next` は完了を告げます。文言は `stage 6 Lifecycle, required stages complete` です。任意の7Aと7Bは、その時点では開いたままです。7Aは同時に起きては困る組み合わせを、7Bは同時に成り立つべき事実を問います。

```text
Optional: stage 7A Local guardrails
  Which simple states or facts must never co-occur?
Optional: stage 7B Local obligations
  Which reachable states imply or require other facts?
```

確認に使うコマンドも段階で変わります。骨格なら `check` とRDRAの図、データの接触なら `csv --kind matrix`、ライフサイクルなら `states` と状態図です。

## 体験を到達状態で見る

段階6の体験は、2つのユースケースに書いてあります。日付の変更は、補充状態を通常から予定へ移し、次回補充日を設定します。遮断は、予定から遮断へ移し、日付を空にします。

```rdra
transitions(ChangeNextRestockDate, Store.restock_status, normal -> scheduled)
sets(ChangeNextRestockDate, Store.next_restock_date == present)

transitions(BlockScheduledRestock, Store.restock_status, scheduled -> blocked)
sets(BlockScheduledRestock, Store.next_restock_date == null)
```

`states --entity Store` は、2本の状態軸を組み合わせて表にします。1本は `restock_status` の3値、もう1本は日付の `null` と `present` です。組み合わせは最大6通りで、届くのは3通りです。この表は段階6と段階7で同じでした。

```text
  RESTOCK_STATUS  NEXT_RESTOCK_DATE  INITIAL  TERMINAL  VIA
  normal          null               yes      no        -
  scheduled       present            no       no        BucStoreRestock/ChangeNextRestockDate
  blocked         null               no       yes       BucStoreRestock/BlockScheduledRestock, BucStoreRestock/ChangeNextRestockDate

  reachable: 3 / bound: 6
  diagnostics:
    [info][NoCreationPath_Store] no creates(...) found; seeded from column defaults
```

`blocked` かつ `null` へのwitnessは2歩です。初期値は `normal` と `null` で、`creates` が無いので列の既定値から始めます。infoの `NoCreationPath_Store` はそのことを示します。1歩目の日付変更で `scheduled` かつ `present` になり、2歩目の遮断で `blocked` になって日付が `null` に戻ります。

VIA列は、そのwitness経路に現れたユースケースです。`blocked` の行に日付変更も並ぶのは、経路の1歩目だからです。遮断へ入る辺は、遮断のユースケースの1本だけです。状態図にすると次のようになります。コマンドの出力は、後の [DDに貼る図](#ddに貼る図) で示します。

```diagram-design rdra-ish-staged-state
```

届かないマスは3つです。`normal` で日付があるマス、`scheduled` で日付が無いマス、`blocked` で日付があるマスです。次の節で足す規則が名指しするのは、後の2つです。`normal` で日付があることは禁止されていません。届かない、というだけです。

## 不変条件と突き合わせて直す

段階7では、共有エンティティへ規則を2つ足します。

```rdra
forbidden(Store, restock_status == blocked, next_restock_date == present)

invariant(Store).when(restock_status == scheduled).then(next_restock_date == present)
```

`check` はinfoのあとに、同じ境界で `OK` を出します。到達した3マスは、どちらの規則も破りません。規則は、遷移が既に避けているマスに名前を付けたものです。`next` は7Aと7Bを `[x]` にします。7Cは開いたまま残ります。7Cが問うのは、値の比較と、エンティティを横断する規則です。必須段階が終わっても、任意の問いは残ります。

ここで、体験と規則のどちらを正とするかが、レビューの論点になります。サンプルの遮断は日付を消します。規則は、遮断中の日付を禁止します。両方が同じことを言っているので、検査は通ります。

食い違いを見るために、サンプルのコピーから次の1行を外しました。サンプル自体は変えていません。

```rdra
sets(BlockScheduledRestock, Store.next_restock_date == null)
```

すると遮断は状態だけを `blocked` にし、日付は `present` のまま残ります。`check --entity Store` は終了コード1で、最短の反例を出します。

```text
error[Forbidden_Store_0]: invariant Forbidden_Store_0 is violated: forbidden state is reachable: restock_status=blocked AND next_restock_date=present witnessed by next_restock_date=present, restock_status=blocked
  counterexample (2 steps):
    start
         + Store#1 (restock_status=normal, next_restock_date=null)
    1. ChangeNextRestockDate [Store#1]
         Store#1.restock_status: normal -> scheduled
         Store#1.next_restock_date: null -> present
    2. BlockScheduledRestock [Store#1]
         Store#1.restock_status: scheduled -> blocked
FAIL: 1 error, 0 warnings in the selected scope, within 1 instance per entity, Int 0..5
```

反例の2歩目には、日付の変更がありません。外した `sets` が効いていないことまで、反例から読み取れます。直し方は2つあります。体験側なら、外した1行を戻します。規則側なら、遮断中の日付を `forbidden` から外します。サンプルは体験側を採っています。1行を戻せば、`check` は再び `OK` になります。

この検査は、エンティティ1個、整数0から5のBFSです。時相的な性質と、インスタンスを2個にした検査は `verify` が担います。今回は走らせていません。枠組みは [形式検証の解説](/blog/2026/rdra-ish-formal-verification/) にあります。

## 文書の材料を出す

ここからは、モデルから文書の材料を出します。文章そのものを書いてくれるわけではなく、貼れる図と表が出ます。ここでは、要求の図をPRD（プロダクト要求文書）に、設計の図をDD（設計文書）に貼る想定です。

どの図も `--format mermaid` で出したものを、SVGに描き直して載せます。シーケンスとERも、同じように描き直しました。

### PRDに貼る図

<!-- derived-from #骨格だけでも図になる -->

段階7まで揃ったモデルで、まずロバストネス図を出します。ヘルプの説明では、ICONIXのboundary、control、entityを、アクターを起点に描く図です。

```bash
rdra-ish diagram step-7-business-rules/src --kind robustness --format mermaid --buc BucStoreRestock
```

```diagram-design rdra-ish-staged-robustness
```

<details>
<summary>コマンドの出力（Mermaid）</summary>

```text
%% rdra-ish diagram=robustness scope=buc:BucStoreRestock
%% kinds: actor screen api usecase entity
%% omitted: buc medium permission
flowchart LR
  actor__OpsStaff(["Operations Staff"]):::actor
  screen__StoreMaintenanceScreen["Store Maintenance"]:::screen
  api__OrganizationLookupApi{{"Organization Lookup API"}}:::api
  api__StoreAdminApi{{"Store Admin API"}}:::api
  usecase__BlockScheduledRestock("Block Scheduled Restock"):::usecase
  usecase__ChangeNextRestockDate("Change Next Restock Date"):::usecase
  entity__Organization[("Organization")]:::entity
  entity__Store[("Store")]:::entity
  actor__OpsStaff --> screen__StoreMaintenanceScreen
  api__OrganizationLookupApi -->|R| entity__Organization
  api__StoreAdminApi -->|U| entity__Store
  screen__StoreMaintenanceScreen -->|Block Scheduled Restock| usecase__BlockScheduledRestock
  screen__StoreMaintenanceScreen -->|Change Next Restock Date| usecase__ChangeNextRestockDate
  screen__StoreMaintenanceScreen -->|Change Store Parent Organization| api__OrganizationLookupApi
  screen__StoreMaintenanceScreen -->|Change Store Parent Organization| api__StoreAdminApi
  usecase__BlockScheduledRestock -->|U| entity__Store
  usecase__ChangeNextRestockDate -->|U| entity__Store
  classDef actor fill:#ffe3e3,stroke:#c92a2a,color:#000;
  classDef screen fill:#e5dbff,stroke:#5f3dc4,color:#000;
  classDef api fill:#c5f6fa,stroke:#0b7285,color:#000;
  classDef usecase fill:#d0ebff,stroke:#1864ab,color:#000;
  classDef entity fill:#fff9db,stroke:#5c940d,color:#000;
```

</details>

ヘッダの `model=` は、前と同じ理由で外しています。

左から見ていきます。形は種類ごとに違い、アクターは両端が丸い形、画面は四角、ユースケースは角丸、APIは六角形、エンティティは円筒です。コマンドのMermaidも同じ形を使います。

アクターのOperations Staffから、画面Store Maintenanceへ辺が伸びます。境界は、この画面です。画面から出る辺のラベルは、ユースケース名です。日付変更と遮断は、角丸のユースケースへ進みます。親組織変更は、Store Admin APIとOrganization Lookup APIの2本に分かれます。

Rは読み、Uは更新です。Organization Lookup APIはOrganizationを読み、Store Admin APIはStoreを更新します。日付変更と遮断のユースケースも、Storeを更新します。

親組織変更には、ユースケースのノードがありません。APIを呼ぶ操作なので、制御はAPIが担います。日付変更と遮断はAPIを呼ばず、ユースケース自身がStoreを更新します。そのため角丸のノードが残ります。つまり制御の実体は、APIを呼ぶ操作ならAPI、呼ばない操作ならユースケース自身です。

出力の `omitted` はbuc、medium、permissionです。描いていないだけで、モデルに無いという意味ではありません。

同じBUCで、コンテキスト図も出します。アクターがどのシステムに届くかを示す図です。

```bash
rdra-ish diagram step-7-business-rules/src --kind context --format mermaid --buc BucStoreRestock
```

```diagram-design rdra-ish-staged-context
```

<details>
<summary>コマンドの出力（Mermaid）</summary>

```text
%% rdra-ish diagram=context scope=buc:BucStoreRestock
%% kinds: actor system
%% omitted: buc permission
flowchart LR
  actor__OpsStaff(["Operations Staff"]):::actor
  system__OrganizationSystem["Organization System"]:::system
  system__StoreAdminSystem["Store Admin System"]:::system
  actor__OpsStaff -.->|Maintain Store Restock| system__OrganizationSystem
  %% derived actor__OpsStaff -> system__OrganizationSystem via buc__BucStoreRestock
  actor__OpsStaff -.->|Maintain Store Restock| system__StoreAdminSystem
  %% derived actor__OpsStaff -> system__StoreAdminSystem via buc__BucStoreRestock
  classDef actor fill:#ffe3e3,stroke:#c92a2a,color:#000;
  classDef system fill:#c5f6fa,stroke:#0b7285,color:#000;
```

</details>

Operations Staffから、Organization SystemとStore Admin Systemへ点線が2本出ます。ラベルはBUC名のMaintain Store Restockです。出力では各辺の直後に `%% derived` のコメントがあり、経由したBUCが `buc__BucStoreRestock` だと書いてあります。外部システムとのイベントは、このモデルにありません。

業務の図は、業務の箱とBUCの包含を描きます。

```bash
rdra-ish diagram step-7-business-rules/src --kind business --format mermaid --buc BucStoreRestock
```

```diagram-design rdra-ish-staged-business
```

<details>
<summary>コマンドの出力（Mermaid）</summary>

```text
%% rdra-ish diagram=business scope=buc:BucStoreRestock
%% kinds: business buc
%% omitted: actor medium permission usecase screen api entity
flowchart LR
  subgraph business__StoreOperations["Store Operations"]
    %% desc business__StoreOperations: Store operations owns restock planning and store master maintenance.
    buc__BucStoreRestock["Maintain Store Restock"]:::buc
    %% desc buc__BucStoreRestock: Keep restock dates and store organization assignments operationally correct.
  end
  classDef business fill:#d3f9d8,stroke:#2b8a3e,color:#000;
  classDef buc fill:#d3f9d8,stroke:#2b8a3e,color:#000;
```

</details>

箱は1つで、中のBUCも1つです。説明文は出力の `%% desc` コメントにあり、Mermaidとして描くと箱には出ません。上の図では、そのコメントを箱に書き入れました。業務の説明は補充計画と店舗マスタの保守、BUCの説明は補充日と所属組織を運用上正しく保つこと、です。BUC間の受け渡しの辺は、運ぶイベントが無いと出ません。このサンプルはBUCが1つなので、その辺もありません。

`--kind usecase` はUC複合図です。段階7では画面、エンティティ、3つの状態が乗ります。段階1のRDRA図を育てた先の図です。ノードが多いので、コマンドだけ置きます。`--actor OpsStaff` で実行すると、範囲はこのアクターが行う3つのユースケースになりました。

```bash
rdra-ish diagram step-7-business-rules/src --kind usecase --format mermaid --actor OpsStaff
```

要求の図と業務フローは、このサンプルでは空です。目標もフローのステップも書いていないからです。`--kind flow` の終了コードは0で、標準エラーは次のとおりです。

```text
note: nothing to draw: the model declares nothing --kind flow draws in this scope
```

出力ファイルはヘッダだけで、`%% kinds: (none)` です。`--kind requirement` も、種類名が `requirement` に変わるだけで同じnoteです。

### DDに貼る図

<!-- derived-from #体験を到達状態で見る -->

設計側では、操作の順序、データの形、状態、画面を別々の図にします。シーケンスから見ます。BUC全体を1枚にすると、ユースケースが番号付きのNoteで区切られて縦に並びます。

```bash
rdra-ish diagram step-7-business-rules/src --kind sequence --format mermaid --buc BucStoreRestock
```

```diagram-design rdra-ish-staged-sequence
```

<details>
<summary>コマンドの出力（Mermaid）</summary>

```text
%% rdra-ish diagram=sequence scope=buc:BucStoreRestock
%% kinds: actor screen usecase api entity
%% omitted: buc medium permission
sequenceDiagram
  actor actor__OpsStaff as Operations Staff
  participant screen__StoreMaintenanceScreen as Store Maintenance
  participant usecase__ChangeNextRestockDate as Change Next Restock Date
  participant api__StoreAdminApi as Store Admin API
  participant api__OrganizationLookupApi as Organization Lookup API
  participant usecase__BlockScheduledRestock as Block Scheduled Restock
  participant entity__Store as Store
  participant entity__Organization as Organization
  Note over screen__StoreMaintenanceScreen: 1. Change Next Restock Date
  actor__OpsStaff ->> screen__StoreMaintenanceScreen: Change Next Restock Date
  screen__StoreMaintenanceScreen ->> usecase__ChangeNextRestockDate: Change Next Restock Date
  alt Store.restock_status == normal
    usecase__ChangeNextRestockDate ->> entity__Store: update restock_status normal -> scheduled, next_restock_date=set
    usecase__ChangeNextRestockDate -->> screen__StoreMaintenanceScreen: done
  else guard fails
    usecase__ChangeNextRestockDate -->> screen__StoreMaintenanceScreen: rejected
  end
  Note over screen__StoreMaintenanceScreen: 2. Change Store Parent Organization
  actor__OpsStaff ->> screen__StoreMaintenanceScreen: Change Store Parent Organization
  screen__StoreMaintenanceScreen ->> api__StoreAdminApi: Store Admin API
  screen__StoreMaintenanceScreen ->> api__OrganizationLookupApi: Organization Lookup API
  api__StoreAdminApi ->> entity__Store: update
  api__OrganizationLookupApi ->> entity__Organization: read
  api__StoreAdminApi -->> screen__StoreMaintenanceScreen: done
  Note over screen__StoreMaintenanceScreen: 3. Block Scheduled Restock
  actor__OpsStaff ->> screen__StoreMaintenanceScreen: Block Scheduled Restock
  screen__StoreMaintenanceScreen ->> usecase__BlockScheduledRestock: Block Scheduled Restock
  alt Store.restock_status == scheduled
    usecase__BlockScheduledRestock ->> entity__Store: update restock_status scheduled -> blocked, next_restock_date=null
    usecase__BlockScheduledRestock -->> screen__StoreMaintenanceScreen: done
  else guard fails
    usecase__BlockScheduledRestock -->> screen__StoreMaintenanceScreen: rejected
  end
```

</details>

1番は日付変更です。画面からユースケースへ渡り、`restock_status` が `normal` のときだけStoreを更新します。状態を `scheduled` にし、`next_restock_date` を設定します。ガードに外れるとrejectedが返ります。

2番は親組織変更です。画面からAPIが2本出ます。Store Admin APIがStoreを更新します。Organization Lookup APIがOrganizationを読みます。ガードの分岐はありません。

3番は遮断です。`scheduled` のときだけ状態を `blocked` へ移し、日付を `null` にします。それ以外はrejectedです。

ロバストネス図と同じ分担です。親組織変更だけがAPIを経由し、日付変更と遮断はユースケースがStoreを直接更新します。1つのユースケースだけを描きたいときは、`--buc` の代わりに `--usecase` を渡します。

データ設計の図はERです。列と多重度が出ます。

```bash
rdra-ish diagram step-7-business-rules/src --kind er --format mermaid --buc BucStoreRestock
```

```diagram-design rdra-ish-staged-er
```

<details>
<summary>コマンドの出力（Mermaid）</summary>

```text
%% rdra-ish diagram=er scope=buc:BucStoreRestock
%% kinds: entity
%% omitted: (none)
erDiagram
  Organization {
    Int id PK
    String code
    String name
  }
  Store {
    Int id PK
    String code
    String name
    Enum restock_status
    DateTime next_restock_date
    Int organization_id FK
  }
  Store }o--|| Organization : ""
```

</details>

Store側が0以上、Organization側がちょうど1です。出力では関係のラベルは空です。`organization_id` は `relate(Store, Organization, N:1)` から導いた外部キーで、手では書いていません。状態の値はこの図に乗らず、列の型だけが出ます。

情報モデルは、列を省いた関係図です。

```bash
rdra-ish diagram step-7-business-rules/src --kind information --format mermaid --buc BucStoreRestock
```

```diagram-design rdra-ish-staged-information
```

<details>
<summary>コマンドの出力（Mermaid）</summary>

```text
%% rdra-ish diagram=information scope=buc:BucStoreRestock
%% kinds: entity statemodel
%% omitted: columns usecase screen api
flowchart LR
  entity__Organization[("Organization")]:::entity
  entity__Store[("Store")]:::entity
  statemodel__Store_restock_status[["Store.restock_status"]]:::statemodel
  entity__Store ---|N:1| entity__Organization
  entity__Store -.-> statemodel__Store_restock_status
  classDef entity fill:#fff9db,stroke:#5c940d,color:#000;
  classDef statemodel fill:#fff9db,stroke:#5c940d,color:#000;
```

</details>

StoreとOrganizationはN:1です。Storeから状態モデル `Store.restock_status` へ点線が伸びます。ERで見た外部キーと、さきほどの状態図が、ここで1枚につながります。

状態図は、[体験を到達状態で見る](#体験を到達状態で見る) に載せた図と同じです。コマンドの出力には状態id、凡例、`classDef` が入ります。ここでは出力をそのまま置きます。`model=` は外しています。

```bash
rdra-ish diagram step-7-business-rules/src --kind state --format mermaid --entity Store
```

```text
%% rdra-ish diagram=state scope=entity:Store
%% kinds: statemodel state usecase
%% omitted: (none)
%% legend: stateunreachable = no reachable state holds it, statedeadlock = an instance cannot leave it, stateend = no transition out
stateDiagram-v2
  state "Store.restock_status" as statemodel__Store_restock_status {
    [*] --> state__Store_normal
    state "normal" as state__Store_normal
    state "scheduled" as state__Store_scheduled
    state "blocked" as state__Store_blocked
    %% transition usecase__ChangeNextRestockDate
    state__Store_normal --> state__Store_scheduled : Change Next Restock Date
    %% transition usecase__BlockScheduledRestock
    state__Store_scheduled --> state__Store_blocked : Block Scheduled Restock
    state__Store_blocked --> [*]
  }
  classDef stateend fill:#dfd,stroke:#383,color:#141
  class state__Store_blocked stateend
```

`blocked` には `stateend` が付いています。外へ出る遷移が無い、という意味です。遷移は、上の節の図と同じ4本です。

画面遷移図は、ノードが1つです。

```bash
rdra-ish diagram step-7-business-rules/src --kind screen --format mermaid --buc BucStoreRestock
```

```diagram-design rdra-ish-staged-screen
```

<details>
<summary>コマンドの出力（Mermaid）</summary>

```text
%% rdra-ish diagram=screen scope=buc:BucStoreRestock
%% kinds: screen
%% omitted: usecase entity
flowchart LR
  screen__StoreMaintenanceScreen["Store Maintenance"]:::screen
  classDef screen fill:#e5dbff,stroke:#5f3dc4,color:#000;
```

</details>

`navigates` が無いので、実線の遷移は出ません。業務上の順番を表す破線は、業務フローから描かれます。フローも無いので、破線も出ません。画面が1枚だけのモデルでは、遷移図はこうなります。

システム間のイベント図も空です。`--kind event` のnoteは、`flow` のnoteと種類名だけが違います。このサンプルには、`raises` と `triggers` のどちらも書いていません。

### 表とスキーマ

図以外の材料も、同じモデルから出ます。

段階3のCRUDは、ユースケースとエンティティの表になります。

```bash
rdra-ish csv step-3-data-touchpoints/src --kind matrix -o matrix.csv
```

遮断のユースケースはまだ無い段階なので、行は2つです。

```text
UseCase,Organization,Store
ChangeNextRestockDate,,U
ChangeStoreParentOrganization,R,U
```

段階7では、規則が受入条件の表になります。`list --kind rule --format markdown` の結果を、rule列だけ日本語に言い換えて載せます。規則に `.label` を付けていないので、label列は空です。業務の言葉での説明は、まだモデルに書いていません。

| kind | label | entities | rule |
| --- | --- | --- | --- |
| forbidden |  | Store | `restock_status == blocked` かつ日付が present |
| invariant |  | Store | `scheduled` ならば日付が present |

データ設計のテキストは、同じモデルからSQL、DBML、JSON Schemaとして出せます。APIの材料はOpenAPIです。

```bash
rdra-ish export step-7-business-rules/src --kind sql -o schema.sql
rdra-ish export step-7-business-rules/src --kind dbml -o schema.dbml
rdra-ish export step-7-business-rules/src --kind json-schema -o schema.json
rdra-ish export step-7-business-rules/src --kind openapi -o openapi.json
```

`export --kind sql` は、エンティティごとに `CREATE TABLE` を書きます。エンティティ内の規則は `CHECK` 制約になり、名前は `Forbidden_Store_0` と `Inv_Store_0` です。外部キー `organization_id` は `relate(Store, Organization, N:1)` から出ます。ERで見た列が、制約つきのDDLになるわけです。

```sql
CREATE TABLE "Store" (
  "id" INTEGER NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "restock_status" "Store_restock_status" NOT NULL DEFAULT 'normal',
  "next_restock_date" TIMESTAMPTZ,
  "organization_id" INTEGER NOT NULL,
  PRIMARY KEY ("id"),
  UNIQUE ("code"),
  CONSTRAINT "Forbidden_Store_0" CHECK (NOT ("restock_status" = 'blocked' AND "next_restock_date" IS NOT NULL)),
  CONSTRAINT "Inv_Store_0" CHECK (NOT ("restock_status" = 'scheduled') OR ("next_restock_date" IS NOT NULL))
);
```

OpenAPIは、APIの契約を書いたときだけ中身を持ちます。このBUCのAPIにあるのは、名前とシステムへの所属だけで、`method` と `path` はありません。そのため `export --kind openapi` の `paths` は空のオブジェクトでした。契約を持つ別サンプル `samples/api-contract` では、同じコマンドが `PATCH /stores/{store_id}/organization` を出します。`operationId` は `StoreOrganizationApi` です。要求と応答のスキーマは、モデルのDTOから作られます。

## 試験的に型と検査を出す

<!-- derived-from ../../projects/rdra-ish/codegen.md#位置づけ -->
<!-- derived-from ../../projects/rdra-ish/codegen.md#互換性の範囲 -->

`codegen` は、モデルをドメインの型と関数にします。位置づけは [コード生成](/projects/rdra-ish/codegen/) にあります。生成物は、エージェントが永続化と配線を足して仕上げる前提です。今回、それを組み込んだサービスはコンパイルしていません。

```bash
rdra-ish codegen step-7-business-rules/src --lang ts -o domain.ts
```

段階7のモデルから出したTypeScriptでは、`Store` が補充状態ごとの型に分かれます。予定中の日付は `DateTime`、遮断中の日付は `null` です。生成コメントは、その型を狭めた規則の位置を指します。予定中は `entities.rdra` の21行目、遮断中は19行目です。

```ts
export type StoreScheduled = Readonly<{
  kind: "Scheduled";
  id: StoreId;
  next_restock_date: DateTime;
}>;

export type StoreBlocked = Readonly<{
  kind: "Blocked";
  id: StoreId;
  next_restock_date: null;
}>;
```

`StoreNormal` の日付は `DateTime | null` です。`fromRow` は、`normal` で日付がある行も受け付けます。生成コメントは、届かないこの組み合わせを `forbidden` の候補として挙げていました。モデルには、まだ書いていません。

外から来た行は `Store.fromRow` が弾きます。予定なのに日付が `null` なら `InvalidRow` で、理由は `present in the state scheduled` です。遮断なのに日付があれば、理由は `null in the state blocked` です。日付変更の関数は `StoreNormal` だけを受け取り、`StoreScheduled` を返します。遮断の関数は `StoreScheduled` だけを受け取り、日付を `null` にした `StoreBlocked` を返します。遮断状態の規則を調べる `storeBlockedRuleViolations` は空配列を返します。規則を破る組み合わせは、型の段階で弾かれ、その関数まで届かないからです。

```ts
export function changeNextRestockDate(
  store: StoreNormal,
  storeNextRestockDate: DateTime,
): Result<ChangeNextRestockDateResult, ChangeNextRestockDateError>;

export function blockScheduledRestock(
  store: StoreScheduled,
): Result<BlockScheduledRestockResult, BlockScheduledRestockError>;
```

検査の材料は、同じコマンドに `--conformance` を付けると出ます。今回は7本のトレースに、5つの移動すべてと、拒否される呼び出し7件が入りました。カバレッジの出力は、モデルとの等価ではなく、境界つきの適合だと自ら断っています。トレースの店舗は、到達状態と同じ3つを通ります。`normal` で日付なし、`scheduled` で日付あり、`blocked` で日付なしの順で、呼び出しは日付変更、遮断の順です。

```text
coverage of traces.txt: bounded conformance to the model, not equivalence
  bound: 1 row created per entity, Int 0..5
  BFS: complete, 3 states; 3 reached by the traces' calls
  moves: 5 of 5 run
  refused calls: 7 tried (NotEnabled 4, NotFound 3)
```

生成コードには `ConformancePort` と `conform` があります。ポートの初期実装は、すべての呼び出しを `Unimplemented` で拒否します。サービスをこのポートにつなぎ、トレースで駆動するのが `check --code` です。レベルは `fresh`（生成ファイルが新しいか）、`build`（加えてコンパイル）、`run`（加えて適合）です。このサンプルには `rdra.toml` が無く、`check --code=fresh` は終了コード1で止まりました。

```text
Error: --code needs an rdra.toml with a [code.rust], [code.go] or [code.ts] table; this model has no rdra.toml
```

ヘルプが互換性の対象にするのは、`check` が通るモデルに対するTypeScriptの状態、行、id、値の集合、スカラーです。遷移関数、規則の関数、`--conformance`、`check --code`、RustとGoは実験的で、リリースごとに変わりえます。

## 出典

段階を追うコマンドは2026-11-29に実行しました。文書向けの図は2026-11-30に、同じ `rdra-ish 3.0.0` で取りました。バイナリは手元でビルドしたリリース版です。サンプルのファイルは変更していません。反例用のモデルは `/tmp` に置いたコピーで、遮断の `sets` を1行だけ消しています。`verify`、TLC、サービスの `check --code=build` と `run` は実行していません。

- 手順の正本は [段階的モデリング](/projects/rdra-ish/incremental-modeling/) と、upstreamの `skills/rdra-ish-write` です。
- 段階ごとのファイルは [店舗補充管理の例](/projects/rdra-ish/examples/store-restock/) にあります。
- 生成コードの保証範囲は [コード生成](/projects/rdra-ish/codegen/) にあります。
- サンプルの木は https://github.com/manji-0/rdra-ish-dsl/tree/3b92f04f/samples/incremental-order です。
