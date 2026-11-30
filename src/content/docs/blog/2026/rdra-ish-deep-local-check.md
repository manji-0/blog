---
title: 言語の意味をLeanの関数にして、ビルドした遷移系と突き合わせる
description: RDRA-ishは言語の断片をLeanの関数として意味づけ、ビルダーが出した遷移系と突き合わせる。Core₀では1行の値域を見る局所検査が、スロット数によらず到達状態とステップを保つことを証明している
summary: "How rdra-ish-dsl embeds a fragment of the language as Lean data and a step function, compares the builder's runs with that semantics on the corpus and on random models, and proves a local check for Core₀: one row's domain is enough to show that the built transition system matches the model's at every slot count, and extends the check to keys (Core₁). Read at the v4.0.0 tag. Comparison counts are the design notes' record and were not re-run."
tags: [rdra-ish, lean, model-checking, semantics]
---

以下はAIに書かせた論文調の解説であり、まともにレビューされていません。

---

## 要旨

<!-- derived-from ./rdra-ish-lean-certificates.md -->
<!-- derived-from ./rdra-ish-fair-liveness-theorems.md -->
<!-- derived-from ./rdra-ish-formal-verification.md -->

要件モデルの検証器は、ビルダーが作った遷移系の上で判定する。縮約や対称性の定理は、その遷移系がモデルの意味と一致することを仮定する。仮定が外れると、エンジンが揃って同じ誤った `ok` を出す。

本稿は、その一致をLeanの関数として持つ試みを解説する。言語の断片をデータにし、ステップを関数にする。コーパスと無作為なモデルを状態ごとに比べ、食い違いは定義の欠陥として直す。`Core₀`では、状態を列挙せず、1行の値域だけで、スロット数がいくつでもビルドした到達状態とステップがモデルの符号化であることを `check_sound` が証明する。

読んだ木は `v4.0.0` のタグ（`24830a0`）である。比較の件数は設計メモの記録であり、本稿では再実行していない。

## 1. ビルダーはどの定理も読んでいない

<!-- derived-from #要旨 -->

これまでの2本は、別々の穴を塞いでいる。[公平な活性の定理](/blog/2026/rdra-ish-fair-liveness-theorems/)は、抽象的な遷移系の上で縮約と対称性が判定を変えない条件を名指す。[証明書](/blog/2026/rdra-ish-lean-certificates/)は、その条件のうち計算結果に依存するものを、実行のたびに検査する。どちらも、ビルダーが言語の定義どおりの遷移系を返したことは読まない。

公開している理論の目録は、この一点を残る危険の筆頭に置く。ビルダーはネイティブ検査器とTLCが共有する。両方の判定が揃っても、共有した読み違えは見えない。Rustの参照実装はビルダーの出力を読まずに同じモデルを解釈するが、設計メモは、参照実装がビルダーの規則を書き写したために両方で同じ欠陥が出た、と記録している。

Leanに置く意義は、その2つのRust実装とソースを共有しない3つ目の読みを持つことにある。証明できる範囲はカーネルが検査し、実行できる関数は同じモデルの上でビルダーと比べられる。

## 2. 言語をデータと関数にする

<!-- derived-from #1-ビルダーはどの定理も読んでいない -->

`proofs/lean/RdraIsh/Deep/` は、モデルをLeanのデータにし、初期状態とステップと規則を関数にする。Mathlibは使わない。エンティティと列は名前ではなく添字で指し、名前は表示と比較に残す。

設計メモは断片をこの順に積む。この木で文面を確認したのは、表の右にある名前だけである。

| 断片 | 足すもの | 確認した名前 |
| --- | --- | --- |
| `Core₀` | 1エンティティ上の生成、更新、削除、代入、遷移、行ガード | `Model.core0` `check` `check_sound` |
| キー | 外部キー、親の束縛、削除ガード、キーの規則 | `dangling_holds` `check1_sound` |
| 量化子 | 他の行への `.has` や `.none` など | `explore_sound` `violated_sound` |
| その先 | バリエーション、2エンティティの1ステップ、分割したユースケース | `State.SameShape` |
| イベント | カウントするトリガ、時計、2エンティティにまたがる分割 | 設計メモは未着手と書く |

`Core₀` には分割、外部キー、バリエーション列がなく、各アクションは1エンティティだけを触る。ガードと選択のガードは、そのステップが束縛する行だけを読み、量化子を持たない。

```lean
def Model.core0 (M : Model) : Bool :=
  M.splits.isEmpty && M.ents.all (·.keys.isEmpty) &&
    M.ents.all (·.cols.all fun c => c.variationValues.isNone) &&
    M.acts.all fun a =>
      a.other.isNone &&
        (a.guard.all fun r => r.place == .param && r.quants.isEmpty) &&
        a.writes.all fun w => w.choices.all fun c =>
          c.copy.isNone && (c.guard.all fun g => g.all fun r => r.place == .param && r.quants.isEmpty)
```

`explore_sound` は、探索の返した状態が `Model.lts` で到達可能であることを言う。燃料を増やせば到達状態を取り切る、という逆は、設計メモが後の仕事に残している。`violated_sound` は、探索の挙げた規則名が、到達状態の上で実際に偽である規則の名前であることを言う。燃料が足りなくて見落とした違反は、この定理の外である。

## 3. 列挙が食い違いを見つける

<!-- derived-from #2-言語をデータと関数にする -->

`lake exe deep-check` は、モデルごとに初期状態、到達状態、ラベル付きの辺、破られた規則を、ビルダーの実行と `Model.succ` の探索とで比べる。モデルのJSONは参照実装の `RefModel` から作り、`SemanticModel` をもう一度読まない。キーが足す規則はダンプせず、Leanが `Model.keyRules` で導く。

`scripts/check-lean-deep.sh` は、その比較のあと、ダンプの写しに欠陥を4つ植える。初期状態を落とす、到達状態の値を変える、辺のラベルを付け替える、破られた規則を消す、である。それぞれを検査器が報告しなければ、スクリプトは失敗する。

設計メモは、2026年11月29日の比較を、参照実装が受け付けるコーパスと形式検証サンプルと、生成器5種の種子100個ずつ、合わせてモデル700件、状態178802、辺1145080と記録している。所要は約10秒である。本稿では再実行していない。比較の外にあるのは、2エンティティのステップでの他行へのコピー、2エンティティへ書く分割、`invokes`、参照実装が拒むモデルである。

最初の比較は18モデルでビルダーと違った。設計メモは、原因をLeanの定義が意味文書の誤った文に従ったことだとする。2列の `!=` を、`==` と同じく両方が非nullのときだけ成り立つものとして読んでいた。言語参照とRustは、`!=` を `==` の否定にする。null同士は等しくなく、nullはあらゆる `!=` を満たす。いまの定義はこちらである。

```lean
def cmpCols (op : Op) (x y : Val) : Bool :=
  match op with
  | .eq => x != .null && y != .null && x == y
  | .ne => !(x != .null && y != .null && x == y)
  | _ => ordered op x y
```

同じ実行は、`col == present` が任意の型の非nullを問うことも取りこぼしていた。`eqLit` はリテラル `present` のとき、値がnullでないことだけを見る。

キー付きの例は、子を作りながらその親を消すユースケースが `DanglingKey_*` を破ることを、具体例で確かめている。`swap_violated` の探索結果は `DanglingKey_Line_Order` である。削除ガードは事前状態を読む。新しい子はまだ欠番なので削除は通り、子は消えた親を名指したまま残る。`dangling_holds` は、そのようなユースケースが無い `NoSwap` のもとで、到達状態のすべてで規則が成り立つと言う。言語がこの組を拒むかどうかは、検査器の欠陥とは別の決定である。

設計メモは、種子を生成器あたり1000に増やした4066モデルで、Lean側の欠陥をさらに2つ記録している。省略可能な親をガードやコピーが読む生成は、その親を束縛して子を結ぶ。Leanは結んでいなかった。生成した行が自分からコピーする値は、ステップのあとで読む。Leanは開始時の値を読み、列の値域の外を残した。両方を直したあと、その4066モデルは一致した、とメモは書く。

ビルダー側でも1つ直っている。`@null` のバリエーション列は値域にnullを持たないので、`u == present` はどの行でも真である。ビルドの `eq_atom` に非nullの値域の腕が無く、偽と読んでいた。参照実装がバリエーションを読み始めてから、無作為モデルがこれを見つけた、とメモは書く。

## 4. 字面ではなく意味を比べる

<!-- derived-from #3-列挙が食い違いを見つける -->

列挙は、選んだスロット数と整数範囲でしか一致を見ない。次の段は、状態を展開せず、すべてのスロット数でビルドした系を `Model.lts` に結びたい。

最初の案は、モデルをLeanの中でビルド構文へコンパイルし、ビルダーの出力と字面で比べることだった。ビルダーは構築の途中で書き換える。2値の列挙に対する `c not in (v1, v0)` は `ff` になる。腕のガードは `Or([c == v1])` になる。選択の `.when` は、後続状態を読むアクションのガードになる。字面を揃えるコンパイラは、この書き換えをすべて再実装し、ビルダーが書き換えを変えるたびに追従しなければならない。そこで検査は、字面ではなく、ステップが残す行を比べる。

ダンプは `lifecycle/ts_dump.rs` が書く。変数の種類、値域、基底値、初期値、アクションの引数、ガード、効果のうち、ステップが読むものを落とさない。`Deep/Built.lean` はそのデータと、探索器のステップのモデルを持つ。束縛は役割ごと、ガードは事前状態と後続、効果は選択を除いて順に適用し、削除はそのあと、選択の組み合わせごとに後続を1つ出す。

## 5. 1行の値域で全スロット数を結ぶ

<!-- derived-from #4-字面ではなく意味を比べる -->

`Core₀` のステップは、束縛した1つのスロットだけを読み書きする。`Local.check` が受け付けるとき、設計メモがC1からC9と呼ぶ事実が成り立つ。本稿はそのうち、検査の形を決めるものを記す。

エンティティとアクションは名前で一対一に対応し、名前は重複しない。各ビルド変数は、モデルのエンティティの存在か列である。初期値は基底値で、スロット数は境界 `β` のとおりである。各アクションは行局所である。引数は1つで、対象エンティティのものである。生成のとき役割は新規になる。それ以外のとき役割は既存になる。ガードと効果は、その引数のスロットだけを読む。

一致の本体は状態全体ではなく、その1行の値である。生成なら、基底値の欠番行だけを見る。生成でないなら、列の値域を満たす存在する行を見る。`Act.post` がその行から残す行の集合と、対応するビルドアクションがスロット0に残す行の集合が、符号化を介して同じである。費用は、その行の列の値域の積であり、エンティティごとのスロット数には依らない。

```lean
theorem check_sound (hc : check M T β = true) :
    (∀ t, (builtLts T).Reach t ↔ ∃ s, (M.lts β).Reach s ∧ t = enc M T s) ∧
    (∀ s, (M.lts β).Reach s → ∀ n t,
      (builtLts T).step (enc M T s) n t ↔
        ∃ t0, (namedLts M β).step s n t0 ∧ t = enc M T t0) :=
  reach_enc (Checked.of hc)
    (fun t => by
      rw [inits_enc hc, List.mem_map]
      exact ⟨fun ⟨s, hs, h⟩ => ⟨s, hs, h.symm⟩, fun ⟨s, hs, h⟩ => ⟨s, hs, h.symm⟩⟩)
    (inits_inv hc)
```

左は到達状態である。ビルドした系で到達する状態は、モデルで到達する状態の符号化であり、その逆も成り立つ。右はステップである。到達したモデル状態の符号化から、ある名前のアクションで進める先は、モデルがその名前で進めた先の符号化である。スロット数は `β` の任意の値でよく、整数の範囲は `β` のものである。

符号化 `enc` は、到達状態の上で単射である。`LocalInj.lean` の `check_iso` は、`check_sound` の2つにこの単射性を加え、2つの到達グラフが同型であることを言う。存在は欠番、存在、削除を0、1、2に写す。列の値は、ビルドした値域での添字である。nullを許す値域ではnullが先に立つ。変数を持たない列は、不変条件により基底値のままなので、符号化に現れなくても状態は復元できる。

## 6. 証明がまだ結ばない一段

<!-- derived-from #5-1行の値域で全スロット数を結ぶ -->

`check_sound` が読むステップは `Built.TS.succ` である。これが探索器 `each_successor` のステップであること自体は、Leanが証明していない。`deep-compile-check` は、ダンプされた各 `Built.TS` を `Built.TS.succ` で探索し、ビルダー自身の実行と状態数と辺数が一致することを要求する。設計メモは、2026年11月29日の700系が一致し、そのうち `Core₀` の220系が局所検査を通ったと記録している。一致の前に、モデル側の欠陥を1つ直している。省略可能な所有者の `Identity` 初期値は、スロット `k` を `k + 1` として持つ。

同じスクリプトは、`Core₀` のビルド系から効果を1つ落とした写しを作り、局所検査が `local check of Core₀ fails` を報告しなければ失敗する。植えた欠陥を黙って受け付けないための検査であり、700件の網羅ではない。

`v4.0.0` では、局所検査がキーまで広がった。`Core₁` は、`Core₀` に `relate` のキーを足した断片である。ガードは、まだステップの行だけを読む。親や子を読むガードは `Core₂` に回る。キーがステップに足すことは3つある。生成は、必須のキーごとに、存在する親のスロットを1つ束縛する。更新と削除は、所有者を変えない。親の削除は、子が残っている間は待つ。

`Local1.lean` の `check1` は、行の部分を `Core₀` と同じく1行の値域で比べ、キーの部分を構文で照らし合わせる。たとえば、削除の待ちを表すガードが、キーごとにちょうど1つあることを見る。`Local1Init.lean` の `check1_sound` は、`check1` が通ったときの一致を言う。所有者の列を重ねた符号化 `enc1` のもとで、ビルドした到達グラフは、すべてのスロット数でモデルのものと一致する。理論メモ `docs/theory/local-check.md` は、2026年11月29日のダンプのうち `Core₁` に入る20系がすべて通ったと記録している。`scripts/check-lean-deep.sh` は、そのうち1つから削除の待ちのガードを落とした写しを作り、検査が報告することを要求する。

次は量化子である。量化子は、ステップが束縛しない行を数えるので、1行の値域では届かない。同じ理論メモは、`Core₁` の削除の待ちの補題を、その種の議論の最初のものと位置づけている。

抽象的な遷移系の上の定理へ、この意味から仮定を供給することも、設計メモが目的に挙げ、この木ではしていない。`Model.lts` は、それらの定理が扱う `LTS` ではある。`Core₀` のモデルからA8の仮説を導く定理は、この木に無い。

## 7. まとめ

<!-- derived-from #3-列挙が食い違いを見つける -->
<!-- derived-from #5-1行の値域で全スロット数を結ぶ -->

ビルダーが返す遷移系を、言語の意味と一致させる読みを、Rustの外に1つ置いた。列挙による比較は、選んだ境界の上で状態と辺と破られた規則を比べ、Leanの定義とビルダーの両方の欠陥を見つけている。`Core₀` の局所検査は、その比較を状態の列挙から切り離し、1行の値域で、すべてのスロット数における到達状態と名前付きステップの一致を証明する。`v4.0.0` では、その一致が同型であることと、キーを足した `Core₁` への拡張も証明されている。

まだ証明でないのは、そのビルドステップが探索器のステップであること、`Core₁` より外の断片、抽象定理の仮説を構文から落とす一段である。件数を再実行せずに記した比較は、設計メモの2026年11月29日の記録である。

## 出典

- `proofs/lean/RdraIsh/Deep/Local.lean` の `Model.core0` と `check`
- `proofs/lean/RdraIsh/Deep/LocalInit.lean` の `check_sound`
- `proofs/lean/RdraIsh/Deep/LocalInj.lean` の `check_iso`
- `proofs/lean/RdraIsh/Deep/Local1.lean` の `check1` と、`Local1Init.lean` の `check1_sound`
- `proofs/lean/RdraIsh/Deep/Semantics.lean` の `cmpCols` と `eqLit`
- `proofs/lean/RdraIsh/Deep/Explore.lean` の `explore_sound` と `violated_sound`
- `proofs/lean/RdraIsh/Deep/Props.lean` の `dangling_holds`
- `proofs/lean/RdraIsh/Deep/Example.lean` の `swap_violated`
- `scripts/check-lean-deep.sh`
- `docs/design/lean-deep-embedding.md`
- `docs/design/lean-deep-compile.md`
- `docs/theory/local-check.md`

木は `v4.0.0` のタグである。`Core₁` の20系は `docs/theory/local-check.md` の記録である。モデル700件、状態178802、辺1145080、種子1000の4066モデル、`Core₀` の220系は、上記2つの設計メモが2026年11月29日の比較として記録した数であり、本稿では再実行していない。
