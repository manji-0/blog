---
title: RDRA-ishを分かったことから段階的にモデルにする
description: 店舗補充を題材にした段階的なモデリング手順。コマンド出力つきで、PRDのロバストネス図とDD向けのシーケンスやERを示す。
summary: "A how-to of staged RDRA-ish modeling on the store-restock sample. Model only the current stage, review it as a diagram, read the next question from next, check a partial model, and repair it from a counterexample. The PRD figures include an ICONIX-style robustness diagram, and the design-doc figures include sequence, ER, information, and state, shown from the command output. Experimental TypeScript domain types and conformance traces are included. Commands ran on rdra-ish 4.0.0, installed with nix from the v4.0.0 tag."
tags: [rdra-ish, modeling, how-to]
---

<!-- textlint-disable ja-technical-writing/no-mix-dearu-desumasu -->

## 要旨

<!-- derived-from #手順はいまの段階だけを足す -->
<!-- derived-from #骨格だけでも図になる -->
<!-- derived-from #次の問いが出る -->
<!-- derived-from #段階2から5で層を重ねる -->
<!-- derived-from #分かったところを検査する -->
<!-- derived-from #体験を到達状態で見る -->
<!-- derived-from #不変条件と突き合わせて直す -->
<!-- derived-from #verifyで性質を検査する -->
<!-- derived-from #文書の材料を出す -->
<!-- derived-from #試験的に型と検査を出す -->

店舗の補充予定を題材に、RDRA-ishの使い方を1つの業務で追います。手順は `rdra-ish-write` の段階表に沿っています。`rdra-ish-buc-create` も同じ表を見ます。コマンドは、`v4.0.0` のタグからnixで入れた `rdra-ish 4.0.0` で実行しました。

この進め方で得られるものは、次のとおりです。

1. 分かったことだけをモデルにできて、その場の図でレビューできます。
2. 次に決めることが、ギャップと問いとして出ます。
3. 未完成のモデルでも、分かったところまで `check` できます。
4. 到達した状態と不変条件を突き合わせます。食い違えば、反例を見て直せます。
5. `verify` で、2インスタンスの探索、時相的な性質、z3による証明を足せます。
6. PRDにはロバストネス図などが出ます。DDにはシーケンス、ER、状態、情報の各図と、DDLや規則の表が出ます。
7. 試験的に、ドメインの型と、それを検査するトレースが出ます。

ファイル一式は [店舗補充管理の例](/projects/rdra-ish/examples/store-restock/) にあります。この記事には写さず、どのコマンドで何が見えるかだけを追います。

図はすべて、手元で `rdra-ish diagram --format mermaid` を実行し、その出力をMermaid CLIでSVGにしたものです。出力のヘッダには `model=` が入ります。値は `src` の絶対パスなので、画像化の前に削りました。それ以外は手を入れていません。

## 追う範囲

<!-- derived-from ../../projects/rdra-ish/incremental-modeling.md#サンプル -->

サンプルは `samples/incremental-order` です。段階ごとにディレクトリが分かれ、各段階は独立した `src/` を持ちます。BUCは `BucStoreRestock`（Maintain Store Restock）です。業務は `StoreOperations` です。

この記事では、BUC（ビジネスユースケース）とUC（ユースケース）を次の意味で使います。

- BUCは、顧客に価値を届ける一連の体験です。このサンプルでは、店舗の補充予定日と所属組織を運用上正しく保つことが、その価値です。
- UCは、BUCを構成する手続きのうち、それだけで意味を持ち、ほかのBUCからも再利用できる作用です。このサンプルでは、補充予定日の変更、親組織の変更、補充の遮断の3つです。

1つのBUCは複数のUCを `contains` で束ねます。同じUCが複数のBUCに入ることもあります。

```text
samples/incremental-order/step-0-scope/src
samples/incremental-order/step-1-buc-skeleton/src
...
samples/incremental-order/step-7-business-rules/src
```

サンプルの木は次のURLです。

https://github.com/manji-0/rdra-ish-dsl/tree/v4.0.0/samples/incremental-order

段階の定義は [段階的モデリング](/projects/rdra-ish/incremental-modeling/) にあります。サイトのページが指すコミットは `169cdf3` です。出力を取り直したのは `v4.0.0` のタグ（`24830a0`）です。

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
| 5 | 列、店舗から組織への `N:1`、システムをまたぐ関係の `coordinates` |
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

段階1では、アクター `OpsStaff` と2つのユースケースを足します。画面とエンティティは、まだありません。

```rdra
actor OpsStaff "Operations Staff"

usecase ChangeNextRestockDate "Change Next Restock Date"
usecase ChangeStoreParentOrganization "Change Store Parent Organization"

performs(OpsStaff, BucStoreRestock)
contains(BucStoreRestock, ChangeNextRestockDate)
contains(BucStoreRestock, ChangeStoreParentOrganization)
```
ここでRDRAの図を出すと、分かっている層だけが描かれます。

```bash
rdra-ish diagram step-1-buc-skeleton/src --kind rdra --format mermaid --buc BucStoreRestock
```

![段階1のRDRA図。システム価値にOperations Staff、システム外部環境にMaintain Store RestockとStore Operations、システム境界に2つのユースケースがある](../../assets/img/rdra-ish-staged/s1-rdra.svg)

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
    - Is any use case started by an event or timer, with no actor at a screen?
```

ここで決めるのは画面です。列やAPIは、まだ問われません。`lint` の `stage-readiness` も同じ判定をinfoで出します。このモデルでは `BucStoreRestock stage 1 (next 2)` でした。coverage scoreは `68/100` でした。点数はモデルの大きさで割った準備度の目安で、検査の合否ではありません。

段階4は、段階0の時点で既に `[x]` です。理由の行は `no use case invokes an API` で、呼ぶAPIが無いので条件を満たしている、という意味です。この印が段階3でどう効くかは、次の節で見ます。

## 段階2から5で層を重ねる

<!-- derived-from ../../projects/rdra-ish/incremental-modeling.md#stage一覧 -->

ここからの4段階は、同じ流れを繰り返します。`next` が出したギャップを埋め、その段階の図で確かめ、もう一度 `next` を実行します。どの段階でも `check` は `OK` でした。

### 段階2: 画面

段階1の `next` が問うたのは、各ユースケースで操作する画面でした。このサンプルでは、2つのユースケースが同じ画面で行われます。足したのは画面1つと `displays` 2行です。

```rdra
screen StoreMaintenanceScreen "Store Maintenance"

displays(ChangeNextRestockDate, StoreMaintenanceScreen)
displays(ChangeStoreParentOrganization, StoreMaintenanceScreen)
```

画面が入ったので、UC複合図で確かめます。

```bash
rdra-ish diagram step-2-screens/src --kind usecase --format mermaid --buc BucStoreRestock
```

![段階2のUC複合図。Operations Staffから2つのユースケースへ点線が出て、どちらのユースケースもStore Maintenance画面へつながる](../../assets/img/rdra-ish-staged/s2-usecase.svg)

Operations Staffから2つのユースケースへ点線が出ます。この辺はモデルに直接書いておらず、`performs(OpsStaff, BucStoreRestock)` とBUCの `contains` から導いたものです。出力では、各辺の直後の `%% derived` コメントがそう書いています。2つのユースケースは、どちらもStore Maintenanceへ届きます。データはまだ何も出てきません。

#### 1つの体験で画面をまたぐ

このサンプルでは、どちらの操作も保守画面1枚で終わります。実際の親組織変更は、店舗一覧で店舗を選び、保守画面から組織の選択画面を開き、選んだ組織を持って保守画面へ戻る流れになるかもしれません。1つのユースケースの中で画面が移るときは、そのユースケースが表示する画面を `displays` で並べ、移り方を `navigates(From, To).via(UseCase)` で書きます。段階1の `next` が問うた「Which screen leads to which, and through which use case?」への答えになります。

段階2のコピーに、次の7行を足しました。サンプル自体は変えていません。

```rdra
screen StoreListScreen "Store List"
screen OrganizationPickerScreen "Organization Picker"

displays(ChangeStoreParentOrganization, StoreListScreen)
displays(ChangeStoreParentOrganization, OrganizationPickerScreen)
navigates(StoreListScreen, StoreMaintenanceScreen).via(ChangeStoreParentOrganization)
navigates(StoreMaintenanceScreen, OrganizationPickerScreen).via(ChangeStoreParentOrganization)
navigates(OrganizationPickerScreen, StoreMaintenanceScreen).via(ChangeStoreParentOrganization)
```

`.via` には、その遷移を起こすユースケースを1つ書きます。同じ画面の組でも、別の操作で移るなら、操作ごとに `navigates` を1行ずつ書けます。`check` は `OK` のままで、`next` も段階2のままです。画面遷移図で確かめます。

```bash
rdra-ish diagram step-2-multi-screen/src --kind screen --format mermaid --buc BucStoreRestock
```

![画面をまたぐ例の画面遷移図。Store ListからStore Maintenanceへ、Store MaintenanceとOrganization Pickerの間を往復する辺があり、どれもChange Store Parent Organizationのラベルが付く](../../assets/img/rdra-ish-staged/s2-multi-screen.svg)

3本の辺には、どれもChange Store Parent Organizationのラベルが付きます。出力では各辺の後に `%% via` コメントがあり、遷移を起こすユースケースのidが書いてあります。BUCで範囲を絞った図には、そのBUCのユースケースが表示する画面だけが出ます。店舗一覧も親組織変更の `displays` に入れたのは、そのためです。日付変更は保守画面1枚で終わるので、遷移を足していません。

UC複合図では、親組織変更から3つの画面へ辺が出ます。

```bash
rdra-ish diagram step-2-multi-screen/src --kind usecase --format mermaid --buc BucStoreRestock
```

![画面をまたぐ例のUC複合図。Change Store Parent OrganizationからOrganization Picker、Store List、Store Maintenanceへ点線が出て、Change Next Restock DateからはStore Maintenanceだけへ出る](../../assets/img/rdra-ish-staged/s2-multi-usecase.svg)

シーケンス図（`--kind sequence`）も、`navigates` で書いた画面の移り方を描きます。

```bash
rdra-ish diagram step-2-multi-screen/src --kind sequence --format mermaid --buc BucStoreRestock
```

![画面をまたぐ例のシーケンス図。2番の親組織変更は、Operations StaffからStore Listへ、Store ListからStore Maintenance、Organization Picker、Store Maintenanceへ移ってから、ユースケースへ渡る](../../assets/img/rdra-ish-staged/s2-multi-sequence.svg)

2番の親組織変更は、店舗一覧から始まります。店舗一覧から保守画面、保守画面から組織選択、組織選択から保守画面へと、画面から画面へのメッセージが `navigates` の順に並びます。その後で、保守画面からユースケースへ渡ります。1番の日付変更は、保守画面1枚のままです。

体験が複数のユースケースにまたがるときは、BUCに `flow` を書きます。`navigates` が無い画面の組には、フローが画面を訪れる順が破線で描かれます。

以降の段階は、元のサンプルの1画面のまま進めます。

`next` は段階2を `[x]` にし、段階3の問いを出します。

```text
Next: stage 3 Data touchpoints
  Which data objects does each use case touch, and which does each screen show?
  Gaps:
    - buc BucStoreRestock: add `creates` / `reads` / `updates` / `deletes(UseCase, Entity)` for the data its use cases touch
  Ask:
    - Which business objects are created, read, updated, or deleted by each use case?
    - Which entities does each screen show?
    - Which nouns are logical data structures, and which are only business vocabulary?
    - Which entities should be shared across multiple BUCs?
```

### 段階3: データの接触

段階3では、エンティティを名前とキーだけで置き、ユースケースからの読み書きを直接書きます。列はまだ書きません。APIもまだ挟みません。

```rdra
entity Store "Store" {
  id: Int @pk
}

entity Organization "Organization" {
  id: Int @pk
}

shows(StoreMaintenanceScreen, Store)
shows(StoreMaintenanceScreen, Organization)

updates(ChangeNextRestockDate, Store)
reads(ChangeStoreParentOrganization, Organization)
updates(ChangeStoreParentOrganization, Store)
```

この段階の確認は、CRUDの表です。

```bash
rdra-ish csv step-3-data-touchpoints/src --kind matrix -o matrix.csv
```

```text
UseCase,Organization,Store
ChangeNextRestockDate,,U
ChangeStoreParentOrganization,R,U
```

日付変更はStoreを更新するだけです。親組織変更は、Organizationを読んでStoreを更新します。同じ接触をロバストネス図で見ると、次のようになります。

```bash
rdra-ish diagram step-3-data-touchpoints/src --kind robustness --format mermaid --buc BucStoreRestock
```

![段階3のロバストネス図。Store Maintenance画面から2つのユースケースへ進み、日付変更はStoreをU、親組織変更はOrganizationをR、StoreをUで触る](../../assets/img/rdra-ish-staged/s3-robustness.svg)

この段階では、どちらのユースケースもエンティティを直接触ります。制御はすべてユースケースにあります。段階7の図と比べると、親組織変更の形の違いが分かります。

`next` は、この段階3のモデルを段階4と判定します。どのユースケースもAPIを呼ばないので、段階4のゲートは「呼んでいるAPIがシステムに属する」を空のまま満たします。次に開くのは段階5で、ギャップは2つのエンティティの列です。

```text
BucStoreRestock "Maintain Store Restock": stage 4 API and access boundary
  ...
  [x] 4  API and access boundary  no use case invokes an API
  [ ] 5  Entity structure         0/2 entities have a column beyond their keys (2 notes)

Next: stage 5 Entity structure
  ...
  Notes:
    - entity Store: Store has no `relate` to another entity this BUC touches: standalone, or owned by one of them?
    - entity Organization: Organization has no `relate` to another entity this BUC touches: standalone, or owned by one of them?
```

APIが要らないBUCなら、このまま段階5へ進めます。このサンプルは、店舗と組織を別々のシステムが持つという要求があるので、段階4を明示的に書きます。

### 段階4: APIと権限の境界

段階4では、親組織変更をAPI越しにします。店舗はStore Admin System、組織はOrganization Systemが持ちます。日付変更は、ユースケースがStoreを直接更新するまま残します。

```rdra
api StoreAdminApi "Store Admin API"
api OrganizationLookupApi "Organization Lookup API"
system StoreAdminSystem "Store Admin System"
system OrganizationSystem "Organization System"

contains(StoreAdminSystem, StoreAdminApi)
contains(OrganizationSystem, OrganizationLookupApi)
invokes(ChangeStoreParentOrganization, StoreAdminApi)
invokes(ChangeStoreParentOrganization, OrganizationLookupApi)
updates(StoreAdminApi, Store)
reads(OrganizationLookupApi, Organization)
```

段階3でユースケースに書いた親組織変更の `reads` と `updates` は消し、APIの `reads` と `updates` に置き換えました。権限と媒体もここで足します。

```rdra
medium OpsConsole "Operations Console"
permission StoreMaintenanceWrite "Store Maintenance Write"

belongs(BucStoreRestock, StoreOperations).by(OpsConsole)
has_permission(OpsStaff, StoreMaintenanceWrite)
requires_permission(ChangeNextRestockDate, StoreMaintenanceWrite)
requires_medium(ChangeNextRestockDate, OpsConsole)
requires_permission(ChangeStoreParentOrganization, StoreMaintenanceWrite)
requires_medium(ChangeStoreParentOrganization, OpsConsole)
requires_permission(StoreAdminApi, StoreMaintenanceWrite)
```

ロバストネス図は、親組織変更のユースケースのノードが消え、2つのAPIに分かれます。

```bash
rdra-ish diagram step-4-api-access-boundary/src --kind robustness --format mermaid --buc BucStoreRestock
```

![段階4のロバストネス図。親組織変更はStore Admin APIとOrganization Lookup APIへ分かれ、日付変更はユースケースのままStoreを更新する](../../assets/img/rdra-ish-staged/s4-robustness.svg)

この図は、段階7の図から遮断のユースケースを除いたものと同じです。図の読み方は [PRDに貼る図](#prdに貼る図) で詳しく扱います。`next` の段階4の行は、`2/2 invoked APIs belong to a system` に変わりました。

画面ごとの制約は手で書きません。ユースケースとAPIに書いた権限と媒体から、画面を通る分を導きます。

```bash
rdra-ish csv step-4-api-access-boundary/src --kind screen-constraints -o screen-constraints.csv
```

```text
screen_id,usecase_id,api_id,required_permissions,required_media
StoreMaintenanceScreen,ChangeNextRestockDate,,StoreMaintenanceWrite,OpsConsole
StoreMaintenanceScreen,ChangeStoreParentOrganization,OrganizationLookupApi,StoreMaintenanceWrite,OpsConsole
StoreMaintenanceScreen,ChangeStoreParentOrganization,StoreAdminApi,StoreMaintenanceWrite,OpsConsole
```

アクター側の権限の過不足は、`actor-permission-audit` で見ます。Operations Staffが持つ `StoreMaintenanceWrite` は、2つのユースケースと、親組織変更からStore Admin APIへの経路で要ります。持っていて要るので、`status` は `ok` です。

```text
actor_id,actor_label,permission_id,permission_label,assigned,required,status,required_usecase_ids,required_api_paths
OpsStaff,Operations Staff,StoreMaintenanceWrite,Store Maintenance Write,true,true,ok,ChangeNextRestockDate|ChangeStoreParentOrganization,ChangeStoreParentOrganization->StoreAdminApi
```

持っていない権限は `missing` に、持っていても使わない権限は `excess` になります。

### 段階5: エンティティの構造

段階5では、列と関係を足します。店舗と組織はどちらもコードで識別するので、`code` を `@unique` にしました。店舗は1つの組織に属します。

```rdra
entity Store "Store" {
  id: Int @pk
  code: String @unique
  name: String
}

entity Organization "Organization" {
  id: Int @pk
  code: String @unique
  name: String
}

relate(Store, Organization, N:1)
```

この `relate` は、Store Admin SystemとOrganization Systemの境界をまたぎます。そこで、親組織変更がこの関係の整合を保つことを `coordinates` で書きます。`coordinates` を書いたユースケースは、両側のシステムで、そのエンティティを操作するAPIを呼んでいなければなりません。親組織変更は2つのAPIを呼んでいるので、この条件を満たします。

```rdra
coordinates(ChangeStoreParentOrganization, Store, Organization)
```

ER図で、列と多重度を確かめます。

```bash
rdra-ish diagram step-5-entity-structure/src --kind er --format mermaid --buc BucStoreRestock
```

![段階5のER図。Storeはid、code、name、organization_id、Organizationはid、code、nameを持ち、StoreがOrganizationを0以上対1で参照する](../../assets/img/rdra-ish-staged/s5-er.svg)

`organization_id` は `relate` から導いた外部キーで、手では書いていません。段階7のERとの違いは、補充状態の2列が無いことだけです。

`next` は段階5を `[x]` にし、段階6の問いを出します。ギャップは、状態を表す `Enum` の列と、それを動かす `transitions` です。`check` のinfoが2件、`NoCreationPath_Organization` と `NoCreationPath_Store` として付いています。どちらのエンティティにも `creates` が無い、という知らせです。

```text
Next: stage 6 Lifecycle
  Which states and event-triggered BUC entries are reachable through the BUCs?
  Gaps:
    - buc BucStoreRestock: add a lifecycle `Enum` column to the entity whose state BucStoreRestock changes, and `transitions` for the use case that moves it
  Ask:
    - Which Enum column and variants represent lifecycle state?
    - Which use case causes each state change?
    ...
```

段階6では、`restock_status` と `next_restock_date` の列、遷移、遮断のユースケースを足します。その結果は、次の次の節の [体験を到達状態で見る](#体験を到達状態で見る) にあります。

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

VIA列は、そのwitness経路に現れたユースケースです。`blocked` の行に日付変更も並ぶのは、経路の1歩目だからです。遮断へ入る辺は、遮断のユースケースの1本だけです。状態図で確かめます。

```bash
rdra-ish diagram step-6-lifecycle/src --kind state --format mermaid --entity Store
```

![Store.restock_statusの状態図。normalからChange Next Restock Dateでscheduledへ、Block Scheduled Restockでblockedへ進み、blockedで終わる](../../assets/img/rdra-ish-staged/s6-state.svg)

`blocked` だけ色が違うのは、出力で `stateend` のクラスが付いているからです。外へ出る遷移が無い状態、という意味です。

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

反例の2歩目には、日付の変更がありません。外した `sets` が効いていないことまで、反例から読み取れます。直し方は3つあります。

1. 体験側で直す。外した1行を戻し、遮断で日付を消す。
2. 規則側で直す。遮断中の日付を `forbidden` から外す。
3. コントローラ側で直す。ユースケースやAPIの読み書きを1つのトランザクションにまとめる。利用者の体験と規則は変えずに済む。

この反例は、遮断が日付を書かないこと自体が原因なので、1か2で直します。サンプルは体験側を採っています。1行を戻せば、`check` は再び `OK` になります。3が効くのは、書くべき値はすべて書いているのに、書き込みが複数のトランザクションに分かれ、その合間の状態が規則を破るときです。次の例で見ます。

### コントローラ側でトランザクションにまとめる

rdra-ishは、ユースケースの書き込みをトランザクションに分けて検査します。呼び出すAPIの書き込みは、APIごとに1つのトランザクションです。APIを通さない直接の書き込みは、`relate` のキーでつながるものが1つにまとまります。トランザクションが複数あるユースケースは、その数だけの手順として順に動きます。手順の合間の状態も、ほかの状態と同じく規則で検査します。合間には、ほかのユースケースが割り込むこともあります。

段階7のコピーに、店舗ごとの補充指示 `RestockOrder` を足しました。遮断は、店舗を遮断にすると同時に、その店舗の補充指示を取り消します。規則は、遮断中の店舗に未処理の補充指示が残らないことです。

```rdra
entity RestockOrder "Restock Order" {
  id: Int @pk
  status: Enum(open, cancelled) @default(open)
}

relate(RestockOrder, Store, N:1)

forbidden(Store, RestockOrder, Store.restock_status == blocked, RestockOrder.status == open).along(Store, RestockOrder)
```

遮断は、店舗をStore Admin APIで、補充指示を新しいRestock Order APIで書きます。遮断が直接書いていた `updates(BlockScheduledRestock, Store)` は、Store Admin APIの呼び出しに置き換えました。

```rdra
api RestockOrderApi "Restock Order API"
contains(StoreAdminSystem, RestockOrderApi)
updates(RestockOrderApi, RestockOrder)
requires_permission(RestockOrderApi, StoreMaintenanceWrite)

invokes(BlockScheduledRestock, StoreAdminApi)
invokes(BlockScheduledRestock, RestockOrderApi)
transitions(BlockScheduledRestock, RestockOrder.status, open -> cancelled)
```

遮断が書く値は、すべてそろっています。それでも `check` は終了コード1で反例を出します。infoの行と、行末のファイル位置は外しています。

```text
error[MultiForbidden_Store_0]: invariant MultiForbidden_Store_0 is violated: multi-entity forbidden state is reachable across [Store, RestockOrder]: Store.restock_status=blocked AND RestockOrder.status=open witnessed by Store(restock_status=blocked); RestockOrder(status=open)
  counterexample (2 steps):
    start
         + RestockOrder#1 (status=open, owner Store=Store#1)
         + Store#1 (restock_status=normal)
    1. ChangeNextRestockDate [Store#1]
         Store#1.restock_status: normal -> scheduled
    2. BlockScheduledRestock_1, transaction 1 of BlockScheduledRestock [Store#1]
         Store#1.restock_status: scheduled -> blocked
FAIL: 1 error, 0 warnings within 1 instance per entity, Int 0..5
```

2歩目の `BlockScheduledRestock_1, transaction 1 of BlockScheduledRestock` が、遮断の1つ目のトランザクションです。店舗はもう `blocked` ですが、補充指示を取り消す2つ目のトランザクションはまだ走っていません。この合間の状態が規則を破ります。日付の列は、この規則が読まないので反例に出ていません。

分かれていることは、シーケンス図にも出ます。

```bash
rdra-ish diagram tx-split/src --kind sequence --format mermaid --usecase BlockScheduledRestock
```

![2つのAPIに分かれた遮断のシーケンス図。Store Admin APIとRestock Order APIの下に、トランザクション1と2のNoteが付く](../../assets/img/rdra-ish-staged/s7-tx-split-sequence.svg)

Store Admin APIに `transaction 1 of BlockScheduledRestock (1 of 2)`、Restock Order APIに `transaction 2 of BlockScheduledRestock (2 of 2)` のNoteが付きます。反例の2歩目は、この1つ目のNoteの後、2つ目の前の状態です。

直し方は、2つの書き込みを1つのAPIにまとめることです。

```rdra
api RestockBlockApi "Restock Block API"
contains(StoreAdminSystem, RestockBlockApi)
updates(RestockBlockApi, Store)
updates(RestockBlockApi, RestockOrder)
requires_permission(RestockBlockApi, StoreMaintenanceWrite)

invokes(BlockScheduledRestock, RestockBlockApi)
```

ユースケース、画面、`transitions` と `sets`、規則は変えていません。利用者が見る操作は同じで、変えたのはコントローラ側の境界だけです。`check` は `OK` に戻ります。シーケンス図では、まとめたAPIに、1つのトランザクション境界を示すNoteが付きます。

```bash
rdra-ish diagram tx-joined/src --kind sequence --format mermaid --usecase BlockScheduledRestock
```

![1つのAPIにまとめた遮断のシーケンス図。Store MaintenanceからRestock Block APIを呼び、transaction (API atomic boundary) のNoteの下でStoreとRestock Orderを更新する](../../assets/img/rdra-ish-staged/s7-tx-sequence.svg)

APIを通さず、遮断がStoreとRestockOrderを直接書く形でも、`check` は通ります。2つのエンティティは `relate` のキーでつながっているので、直接の書き込みは1つのトランザクションになります。

## verifyで性質を検査する

<!-- derived-from #不変条件と突き合わせて直す -->

ここまでの `check` は、エンティティあたり1インスタンス、整数0から5の境界で、状態規則を幅優先探索します。`verify` は既定でインスタンスを2個に広げ、状態規則に加えて時相的な性質を検査します。z3があれば、状態規則を行数によらず証明することも試みます。TLCと突き合わせる `--with-tlc` は、今回は使っていません。枠組みは [形式検証の解説](/blog/2026/rdra-ish-formal-verification/) にあります。

### 段階7をそのまま検査する

```bash
rdra-ish verify step-7-business-rules/src
```

z3が証明に使った補題の行（`lemma:`）は外しています。

```text
bounds: 2 instances per entity, Int 0..5 (TLA+ InstanceCount=2, IntRange=0..5); no state cap per BFS cone, memory 16GiB; entities a check does not read are unbounded
cones: 1 for 2 invariant(s) and 0 after-assert(s)
temporal properties: none
state models (BFS on 2 entity cones): 1 state model, 3 states witnessed, 0 deadlocks, 0 use cases that never run
proof (Z3 version 4.8.12 - 64 bit): 2 state rules, for any number of rows, in the whole model
proved: Forbidden_Store_0 (for any number of rows, in the whole model)
proved: Inv_Store_0 (for any number of rows, in the whole model)
proof: 2 proved, 0 unproved, 0 out of scope
Cone_Forbidden_Store_0 [Forbidden_Store_0, Inv_Store_0]: ok (9 states)
result: ok
OK: no errors within 2 instances per entity, Int 0..5; 2 of 2 rules proved for any number of rows, in the whole model
```

`2 instances per entity` は、エンティティごとに行を2つまで置く、という境界です。店舗の表に最大2行、組織の表に最大2行ある世界を、すべてたどります。業務に店舗が2つしかない、という意味ではありません。行と行の絡む現象が起きうる、いちばん小さい世界を選んでいます。行が1つだけだと、別の店舗への操作が割り込むことや、ある店舗だけが放っておかれることは起きません。アクターは数えません。モデルが持つのは、どの行にどの操作が起きうるかだけで、担当者の人数や時間は持っていません。

2つの規則は、どちらも `Store` の2列だけを読むので、1つの円錐（cone）にまとまります。円錐は、検査する規則が読む変数と、それを動かすユースケースだけに絞った探索です。店舗の行2つで9状態を調べ、`ok` でした。行き詰まる状態（deadlock）と、一度も動かないユースケースは0件です。

証明の行は、z3が2つの規則を `for any number of rows` で示したことを言います。幅優先探索が見たのは店舗の行2つまでですが、証明は店舗がいくつあっても成り立つという主張です。実際の店舗が何千あっても、状態規則はこの証明が覆います。一方、次に見る時相的な性質は証明の対象外で、行2つまでの世界でしか確かめていません。小さい世界で起きない不具合は大きい世界でも起きにくい、という経験則に乗った検査です。行を増やすなら `--instances Store=3` のように渡します。外した補題の中には、存在する店舗の `(restock_status, next_restock_date)` は `(normal, null)`、`(scheduled, present)`、`(blocked, null)` のどれかだ、というものがあります。`states` の表で見た3マスと同じです。手元のz3は4.8.12で、証明の資源上限を測った5.1.0とは版が違う、という注記も出ました。どちらの規則も証明は通っています。

### 業務の要求を性質にする

`property` は `verify` だけが検査します。性質は、モデルを眺めて書くのではなく、業務の要求から書きます。店舗補充の運用で守りたいことを、3つ挙げました。

1. 予定した補充は、いずれ完了して通常に戻る。
2. どの店舗も、また補充を受けられる状態に戻れる。
3. 予定していない補充は遮断できない。

比べるために、モデルを眺めて書いた性質も1つ足します。段階7では、遮断から出る遷移がありません。

4. 遮断した店舗は遮断のまま。

段階7のコピーに、この4つを書きました。

```rdra
property ScheduledCompletes "予定した補充は、いずれ完了して通常に戻る"
  leads_to(Store.restock_status == scheduled, Store.restock_status == normal)

property NormalReachable "どの店舗も、また補充を受けられる状態に戻れる"
  can_reach(Store.restock_status == normal)

property DateBeforeBlock "予定していない補充は遮断できない"
  precedes(Store.next_restock_date == present, Store.restock_status == blocked)

property BlockedStaysBlocked "遮断した店舗は遮断のまま"
  stable(Store.restock_status == blocked)
```

`leads_to` は、前者が成り立ったら、いずれ後者が成り立つことです。`can_reach` は、どの到達状態からも、目標へ届く道が残ることです。`precedes` は、後者が成り立つ時点までに、前者が一度は成り立ったことです。`stable` は、一度成り立ったら、次の手順でも成り立つことです。

結果は、3と4が `ok`、1と2が反例でした。

```text
property DateBeforeBlock (BFS on its cone): ok
property BlockedStaysBlocked (BFS on its cone): ok
```

### 反例から欠けた体験を読む

2の反例です。

```text
error[NormalReachable]: property NormalReachable is violated: from the counterexample's last state no path reaches its goal for Store#1
  counterexample (1 step):
    start
         + Store#1 (restock_status=normal)
         + Store#2 (restock_status=normal)
    1. ChangeNextRestockDate [Store#1]
         Store#1.restock_status: normal -> scheduled
  confined: from there Store#1 stays within 6 reachable states, where its goal never holds:
    restock_status = scheduled
    restock_status = blocked
```

店舗1は、予定に入った時点で、通常へ戻る道を失います。`confined` の行は、そこから届く状態が予定と遮断だけだと言っています。予定を閉じる手続きも、遮断を解く手続きも、モデルにありません。

1の反例です。

```text
error[ScheduledCompletes]: property ScheduledCompletes is violated: its leads_to trigger holds for Store#1 after step 1, and its goal never holds from then on
  counterexample (4 steps):
    start
         + Store#1 (restock_status=normal)
         + Store#2 (restock_status=normal)
    1. ChangeNextRestockDate [Store#1]
         Store#1.restock_status: normal -> scheduled
    2. ChangeNextRestockDate [Store#2]
         Store#2.restock_status: normal -> scheduled
    3. BlockScheduledRestock [Store#1]
         Store#1.restock_status: scheduled -> blocked
    4. BlockScheduledRestock [Store#2]
         Store#2.restock_status: scheduled -> blocked
    then nothing changes forever
```

2つの店舗が予定から遮断へ進み、`then nothing changes forever` で止まります。こちらも、予定を閉じる手続きが無いことを指しています。ただし、この反例には性質の書き方の甘さも出ています。予定が遮断で終わるのも、業務としては正当です。

3が `ok` なのは、遮断へ入る遷移が予定からしか無いからです。いまはほぼ自明ですが、将来、通常から直接遮断する遷移を足したときの歯止めになります。

4の `ok` は、業務が正しいことを意味しません。遮断から出る遷移が、モデルに無いだけです。実際の運用では、遮断はいずれ解除されるはずです。

### 完了と解除を足して直す

コピーに、予定を閉じる手続きと、遮断を解く手続きを足しました。完了は予定から通常へ戻し、補充予定日を空にします。解除は遮断から通常へ戻します。

```rdra
usecase CompleteRestock "Complete Restock"
usecase UnblockRestock "Unblock Restock"

contains(BucStoreRestock, CompleteRestock)
displays(CompleteRestock, StoreMaintenanceScreen)
updates(CompleteRestock, Store)
transitions(CompleteRestock, Store.restock_status, scheduled -> normal)
sets(CompleteRestock, Store.next_restock_date == null)
requires_permission(CompleteRestock, StoreMaintenanceWrite)
requires_medium(CompleteRestock, OpsConsole)

contains(BucStoreRestock, UnblockRestock)
displays(UnblockRestock, StoreMaintenanceScreen)
updates(UnblockRestock, Store)
transitions(UnblockRestock, Store.restock_status, blocked -> normal)
requires_permission(UnblockRestock, StoreMaintenanceWrite)
requires_medium(UnblockRestock, OpsConsole)
```

1は、完了か遮断で終わる、に書き直しました。`.fair(CompleteRestock)` は、完了が店舗ごとに放置されないことを仮定します。

```rdra
property ScheduledEnds "予定した補充は、完了か遮断で終わる"
  leads_to(Store.restock_status == scheduled, Store.restock_status in (normal, blocked)).fair(CompleteRestock)
```

この状態で `verify` すると、1から3は `ok` になり、4が反例になります。

```text
error[BlockedStaysBlocked]: property BlockedStaysBlocked is violated: its stable condition holds for Store#1 before step 3 and is false after it
  counterexample (3 steps):
    start
         + Store#1 (restock_status=normal)
         + Store#2 (restock_status=normal)
    1. ChangeNextRestockDate [Store#1]
         Store#1.restock_status: normal -> scheduled
    2. BlockScheduledRestock [Store#1]
         Store#1.restock_status: scheduled -> blocked
    3. UnblockRestock [Store#1]
         Store#1.restock_status: blocked -> normal
```

反例の3歩目は、足したばかりの解除です。4は、業務の規則ではなく、モデルの欠落を固めた性質でした。性質が `ok` でも、モデルに無いものをなぞっただけのことがあります。4は消しました。

残した3つで `verify` すると、すべて `ok` で、2つの状態規則も証明されます。性質が置いた仮定は、出力に書き出されます。

```text
  ScheduledEnds assumes weak fairness per instance on CompleteRestock
can_reach (BFS on 1 cone): 1 checked, 0 violated
property DateBeforeBlock (BFS on its cone): ok
proof: 2 proved, 0 unproved, 0 out of scope
Cone_Forbidden_Store_0 [Forbidden_Store_0, Inv_Store_0]: ok (9 states)
Cone_ScheduledEnds [ScheduledEnds]: ok (9 states)
result: ok
OK: no errors within 2 instances per entity, Int 0..5; 2 of 2 rules proved for any number of rows, in the whole model
```

`leads_to` が言えるのは「いずれ」だけです。実際の要求は「予定日を過ぎたら」という期限つきでしょう。期限は、時計の `now` と `condition` を使い、期限切れを扱う遷移と規則として別に書きます。`.fair(CompleteRestock)` も要求ではなく、担当者が各店舗の完了をいずれ行う、という運用の前提です。前提が崩れる運用なら、この `ok` も崩れます。

### 公平性が要る理由

`.fair(CompleteRestock)` を外して `verify` すると、反例が出ます。

```text
error[ScheduledEnds]: property ScheduledEnds is violated: its leads_to trigger holds for Store#1 after step 1, and its goal never holds from then on
  counterexample (3 steps):
    start
         + Store#1 (restock_status=normal)
         + Store#2 (restock_status=normal)
    1. ChangeNextRestockDate [Store#1]
         Store#1.restock_status: normal -> scheduled
    2. ChangeNextRestockDate [Store#2]
         Store#2.restock_status: normal -> scheduled
    3. CompleteRestock [Store#2]
         Store#2.restock_status: scheduled -> normal
    then loops back to step 2
```

店舗2が予定と完了を繰り返すあいだ、店舗1は予定のまま放っておかれます。`.fair` の無い `leads_to` が仮定するのは、何かの手順がいずれ進むことだけです。店舗2が進み続ければ、その仮定は満たされます。`.fair(CompleteRestock)` は、店舗ごとに、完了できる状態が続くならいずれ完了する、と仮定します。この反例は店舗の行が2つないと起きないので、1行で探索する `check` では見つかりません。

## 文書の材料を出す

ここからは、モデルから文書の材料を出します。文章そのものを書いてくれるわけではなく、貼れる図と表が出ます。ここでは、要求の図をPRD（プロダクト要求文書）に、設計の図をDD（設計文書）に貼る想定です。

### PRDに貼る図

<!-- derived-from #骨格だけでも図になる -->

段階7まで揃ったモデルで、まずロバストネス図を出します。ICONIXのboundary、control、entityを、アクターを起点に描く図です。

```bash
rdra-ish diagram step-7-business-rules/src --kind robustness --format mermaid --buc BucStoreRestock
```

![段階7のロバストネス図。Operations StaffからStore Maintenance画面を経て、2つのユースケースと2つのAPIへ進み、StoreとOrganizationに届く](../../assets/img/rdra-ish-staged/s7-robustness.svg)

左から見ていきます。形は種類ごとに違い、アクターは両端が丸い形、画面は四角、ユースケースは角丸、APIは六角形、エンティティは円筒です。

アクターのOperations Staffから、画面Store Maintenanceへ辺が伸びます。境界は、この画面です。画面から出る辺のラベルは、ユースケース名です。日付変更と遮断は、角丸のユースケースへ進みます。親組織変更は、Store Admin APIとOrganization Lookup APIの2本に分かれます。

Rは読み、Uは更新です。Organization Lookup APIはOrganizationを読み、Store Admin APIはStoreを更新します。日付変更と遮断のユースケースも、Storeを更新します。

親組織変更には、ユースケースのノードがありません。APIを呼ぶ操作なので、制御はAPIが担います。日付変更と遮断はAPIを呼ばず、ユースケース自身がStoreを更新します。そのため角丸のノードが残ります。つまり制御の実体は、APIを呼ぶ操作ならAPI、呼ばない操作ならユースケース自身です。

出力の `omitted` はbuc、medium、permissionです。描いていないだけで、モデルに無いという意味ではありません。

同じBUCで、コンテキスト図も出します。アクターがどのシステムに届くかを示す図です。

```bash
rdra-ish diagram step-7-business-rules/src --kind context --format mermaid --buc BucStoreRestock
```

![コンテキスト図。Operations StaffからOrganization SystemとStore Admin Systemへ、Maintain Store Restockのラベル付きの点線が出る](../../assets/img/rdra-ish-staged/s7-context.svg)

Operations Staffから、Organization SystemとStore Admin Systemへ点線が2本出ます。ラベルはBUC名のMaintain Store Restockです。出力では各辺の直後に `%% derived` のコメントがあり、経由したBUCが `buc__BucStoreRestock` だと書いてあります。外部システムとのイベントは、このモデルにありません。

業務の図は、業務の箱とBUCの包含を描きます。

```bash
rdra-ish diagram step-7-business-rules/src --kind business --format mermaid --buc BucStoreRestock
```

![業務の図。Store Operationsの箱の中にMaintain Store Restockが1つある](../../assets/img/rdra-ish-staged/s7-business.svg)

箱は1つで、中のBUCも1つです。説明文は出力の `%% desc` コメントにあり、図の箱には出ません。業務の説明は補充計画と店舗マスタの保守、BUCの説明は補充日と所属組織を運用上正しく保つこと、です。BUC間の受け渡しの辺は、運ぶイベントが無いと出ません。このサンプルはBUCが1つなので、その辺もありません。

段階2で使ったUC複合図も、段階7まで来るとエンティティと状態が乗ります。`--buc` の代わりに `--actor OpsStaff` で範囲を決めると、このアクターが行う3つのユースケースが対象になります。

```bash
rdra-ish diagram step-7-business-rules/src --kind usecase --format mermaid --actor OpsStaff
```

![段階7のUC複合図。Operations Staffから3つのユースケースへ点線が出て、ユースケースから画面、Store、Organization、状態scheduledとblockedへ辺が出る](../../assets/img/rdra-ish-staged/s7-usecase.svg)

日付変更と遮断からは、`transitions` の辺が状態 `scheduled` と `blocked` へ伸びます。`normal` へ入る辺は無く、初期状態として置かれているだけです。親組織変更の `reads` と `updates` は、ユースケースに直接書いたものではありません。段階4でAPIへ移した読み書きを、`invokes` をたどってユースケースへ寄せたものです。出力ではそれぞれの辺の後に、`%% derived ... via api__OrganizationLookupApi` のように経由したAPIが書いてあります。図では `omitted` にAPIが入っているので、APIのノードは出ません。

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

![BucStoreRestockのシーケンス図。日付変更、親組織変更、遮断の3つが番号付きで並ぶ](../../assets/img/rdra-ish-staged/s7-sequence.svg)

1番は日付変更です。画面からユースケースへ渡り、`restock_status` が `normal` のときだけStoreを更新します。状態を `scheduled` にし、`next_restock_date` を設定します。ガードに外れるとrejectedが返ります。

2番は親組織変更です。画面からAPIが2本出ます。Store Admin APIがStoreを更新します。Organization Lookup APIがOrganizationを読みます。ガードの分岐はありません。

3番は遮断です。`scheduled` のときだけ状態を `blocked` へ移し、日付を `null` にします。それ以外はrejectedです。

ロバストネス図と同じ分担です。親組織変更だけがAPIを経由し、日付変更と遮断はユースケースがStoreを直接更新します。1つのユースケースだけを描きたいときは、`--buc` の代わりに `--usecase` を渡します。

データ設計の図はERです。列と多重度が出ます。

```bash
rdra-ish diagram step-7-business-rules/src --kind er --format mermaid --buc BucStoreRestock
```

![段階7のER図。StoreがOrganizationを0以上対1で参照する](../../assets/img/rdra-ish-staged/s7-er.svg)

Store側が0以上、Organization側がちょうど1です。出力では関係のラベルは空です。`organization_id` は `relate(Store, Organization, N:1)` から導いた外部キーで、手では書いていません。状態の値はこの図に乗らず、列の型だけが出ます。

情報モデルは、列を省いた関係図です。

```bash
rdra-ish diagram step-7-business-rules/src --kind information --format mermaid --buc BucStoreRestock
```

![情報モデル。StoreとOrganizationがN:1で、Storeから状態モデルStore.restock_statusへ点線が出る](../../assets/img/rdra-ish-staged/s7-information.svg)

StoreとOrganizationはN:1です。Storeから状態モデル `Store.restock_status` へ点線が伸びます。ERで見た外部キーと、さきほどの状態図が、ここで1枚につながります。

状態図は、[体験を到達状態で見る](#体験を到達状態で見る) に載せた図と同じです。段階6と段階7で出力は変わりません。

画面遷移図は、ノードが1つです。

```bash
rdra-ish diagram step-7-business-rules/src --kind screen --format mermaid --buc BucStoreRestock
```

![画面遷移図。Store Maintenanceの1ノードだけ](../../assets/img/rdra-ish-staged/s7-screen.svg)

`navigates` が無いので、実線の遷移は出ません。業務上の順番を表す破線は、業務フローから描かれます。フローも無いので、破線も出ません。画面が1枚だけのモデルでは、遷移図はこうなります。画面をまたぐ場合の図は、[段階2](#段階2-画面) の例にあります。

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

検査の材料は、同じコマンドに `--conformance` を付けると出ます。今回は7本のトレースに、5つの移動すべてと、拒否される呼び出し7件が入りました。カバレッジの1行目に書いたとおり、これはモデルとの等価ではなく、境界つきの適合です。トレースの店舗は、到達状態と同じ3つを通ります。`normal` で日付なし、`scheduled` で日付あり、`blocked` で日付なしの順で、呼び出しは日付変更、遮断の順です。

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

互換性を保つのは、`check` が通るモデルから出したTypeScriptの状態、行、id、値の集合、スカラーです。遷移関数、規則の関数、`--conformance`、`check --code`、RustとGoは実験的で、リリースごとに変わりえます。

## 出典

記事のコマンド出力と図は、2026-11-30に、`v4.0.0` のタグからnixでビルドした `rdra-ish 4.0.0` で取り直しました。それより前に、リリース前のコミット `3b92f04f` のバイナリでも同じコマンドを実行しています。2つの出力を比べると、生成コードの先頭にある版の表記を除けば、違いはシーケンス図だけでした。`navigates` の画面遷移と、分かれたトランザクションのNoteが、4.0.0で描かれるようになっています。画像は、Mermaid CLI 11.17.1でSVGにしたものです。サンプルのファイルは変更していません。反例用のモデルは `/tmp` に置いたコピーで、遮断の `sets` を1行だけ消しています。画面をまたぐ例も、段階2のコピーに7行足したものです。トランザクションの例は、段階7のコピーに補充指示と2通りのAPIを足したものです。`verify` の例も段階7のコピーで、z3 4.8.12を使いました。TLC、サービスの `check --code=build` と `run` は実行していません。

- 手順の正本は [段階的モデリング](/projects/rdra-ish/incremental-modeling/) と、upstreamの `skills/rdra-ish-write` です。
- 段階ごとのファイルは [店舗補充管理の例](/projects/rdra-ish/examples/store-restock/) にあります。
- 生成コードの保証範囲は [コード生成](/projects/rdra-ish/codegen/) にあります。
- サンプルの木は https://github.com/manji-0/rdra-ish-dsl/tree/v4.0.0/samples/incremental-order です。
