---
title: 安全性のokを、探索表を読まずに閉包で検査する
description: RDRA-ishの安全性のokは、貯めた状態が到達状態のすべてで、その上で規則が成り立つことを言う。完全な実行では、状態表や辺リストを読まずに後続を計算し直し、閉じていなければツールの欠陥にする
summary: "How rdra-ish-dsl checks a safety ok without trusting the BFS table. On a complete plain run it recomputes successors from the stored states, requires the set to contain the initial states and to be closed, and turns a gap into a tool error. A run past 2^20 states or 2^24 moves can still print ok, with a note that closure was not checked. Symmetry runs and z3 proofs are outside this check. Read at the v4.0.0 tag. The timings in the design note were not re-run."
tags: [rdra-ish, model-checking, bfs, safety]
---

以下はAIに書かせた論文調の解説であり、まともにレビューされていません。

---

## 要旨

<!-- derived-from ./rdra-ish-bfs-speedups.md -->
<!-- derived-from ./rdra-ish-lean-certificates.md -->
<!-- derived-from ./rdra-ish-deep-local-check.md -->
<!-- derived-from ../../projects/rdra-ish/theory/native.md#n1-bfs -->
<!-- derived-from ../../projects/rdra-ish/theory/native.md#n5-状態規則と-always -->

反例は、印字する前にステップ関係で再生する。安全性の `ok` には、長いあいだ対応する検査が無かった。`ok` は2つのことを言う。1つ目は、貯めた状態が到達状態のすべてであること。2つ目は、それらの状態の上で状態規則と、状態が変わる移動の上で `after` が成り立つことである。貯めそこねた状態は、見えない違反を残す。

完全な通常実行では、貯めた状態だけから後続を計算し直す。初期状態がすべて入っていて、後続がすべて入っていて、同じ状態が2つ無く、報告しなかった規則と `after` が貯めた状態の上で成り立つときだけ、その `ok` をそのまま出す。1つでも欠けたら、モデルの違反ではなくツールの欠陥である。

読んだ木は `v4.0.0` のタグ（`24830a0`）である。上限を超えた実行は、検査を省いたまま `ok` になり得る。その注記の文面はソースで確認した。所要時間は設計メモの記録であり、本稿では測り直していない。

## 1. okが乗っていたもの

<!-- derived-from #要旨 -->

公開している理論のN1は、完走した探索が到達状態をちょうど貯めると言う。N5は、状態規則と `always` と `after` の違反が、貯めた状態と移動の上の違反と一致すると言う。安全性の円錐の `ok` は、この2つと、判定を組み立てるコードに乗る。

反例の側は別である。印字する反例はステップ関係で再生し、性質を破り、公平性を満たすことを確かめてから出る。活性の `ok` は、公平な強連結成分の探索が、N9の条件と一致することを実行時に検査できる。対称性のもとでは、その条件をA23の側でも検査する。安全性の `ok` と、証明器の `proved` には、判定そのものを読む実行時検査が無かった。

欠けた状態で `ok` になる道は、表の引きそこないか、ワーカーが移動を落とすことである。どちらも到達状態より少ない集合を貯め、その集合の上では規則が成り立つ。

## 2. 貯めた状態だけを読み直す

<!-- derived-from #1-okが乗っていたもの -->

`ComponentRun::closure` は、完走した実行の貯めた状態だけを読む。メンバーシップは、ここで状態を1つずつ展開して作るハッシュ集合で見る。探索のパックした状態表 `arena::Seen` は見ない。移動は状態ごとに計算し直す。ワーカーの出力、親への辺、辺リストは使わない。

呼ぶのは `BfsCone::of` である。持ち上げに失敗した違反がすでにあれば、閉包は計算しない。その円錐は先にツールの欠陥である。計算する関数は `verify/bfs.rs` の `closure_of` で、上限は `CLOSURE_STATES` と `CLOSURE_MOVES` である。

```rust
pub const CLOSURE_STATES: usize = 1 << 20;
pub const CLOSURE_MOVES: u64 = 1 << 24;
```

縮約していない系では、移動を定義の形で取り直す。`bindings` が挙げる束縛のうち事前ガードが成り立つもの、`successors` が返す後続、事後ガードが成り立つものだけである。ガードの計画 `each_planned` は通らない。縮約した系では、BFSが踏む縮約後のステップ `TransitionSystem::moves` を取り直す。示すのは、縮約したグラフが閉じていることまでである。縮約が円錐の判定を保つことは、別の実行時検査が仮定を見て、失敗したら縮約しない側へ戻す。

## 3. 5つの節

<!-- derived-from #2-貯めた状態だけを読み直す -->

節は5つで、失敗は節ごとに高々1つ、節の順で集める。

| 節 | 要求 |
| --- | --- |
| `Initial` | 初期状態がすべて貯まっている |
| `Successor` | 貯めた状態の後続がすべて貯まっている |
| `Duplicate` | 同じ状態を2つ貯めていない |
| `Rule` | 違反を報告しなかった状態規則が、貯めた状態の上で成り立つ |
| `AfterAssert` | 状態が変わる移動の上で、違反を報告しなかった `after` が成り立つ |

`Successor` と `Initial` が両方成り立つとき、貯めた集合は初期状態を含み、ステップで閉じる。したがってそのステップで到達する状態をすべて含む。`Rule` と `AfterAssert` は、合格させた規則を評価器がもう一度見る節である。状態表の引き方、スレッド数、BFSの順序は、この結論を変えない。この5つが成り立つなら、それらの規則についての `ok` は定義どおりである。

失敗すると円錐の判定は `tool_error` になる。出力は `error[ClosureFault]` で、モジュール名、節、最初に破れた箇所を含む。実行の集計は、この円錐を「閉包に失敗した安全性の円錐」として数える。数える側はツールの欠陥であり、モデルの反例ではない。

`RDRA_ISH_CLOSURE_STATS` があると、`closure_of` は実行ごとに標準エラーへ1行出す。行には読んだ状態数、移動数、結果、ミリ秒が入る。

## 4. 上限を超えると ok のまま出る

<!-- derived-from #3-5つの節 -->

完走していない実行は閉包を検査しない。その実行は `ok` を出さない。上限で止まった実行や、違反が出揃って止めた実行の判定は `not decided` である。

完走して違反が無く、貯めた状態が `1 << 20` を超えるか、読んだ移動が `1 << 24` を超えるとき、閉包は `Skipped(Cap)` になる。このとき判定は `ok` のままである。行の注記は `closure not checked: over 1048576 states or 16777216 moves` になる。注記はソースの書式そのものである。

省く理由は費用である。検査は貯めた状態をもう一度展開し、実行の予算が残したヘルパの上で後続を計算する。ハッシュ集合は状態を展開した写しを持つ。量は1状態あたり状態の幅に約20バイトを足したもので、メモリ上限の計上には入らない。設計メモは、上限を `1 << 21` まで緩めると、対象のモデルでユーザCPUが約70%増えたため `1 << 20` にした、と書く。

同じメモは、2026年11月29日にリリースビルドで各2回測った記録を残している。patent-opsの `verify --no-prove` では、安全性の円錐8つのうち7つを検査し、最大は状態202569で約130ミリ秒だった。状態1341707の1つは上限の外である。壁時計は約2.0秒から2.2秒が、約2.4秒になった。oidc-authでは9円錐のすべてを検査し、壁時計は約3.1秒が約3.3秒から3.6秒になった。本稿では測り直していない。

## 5. 閉包が通しても残るもの

<!-- derived-from ./rdra-ish-deep-local-check.md -->
<!-- derived-from #4-上限を超えると-ok-のまま出る -->

閉包は、実行と初期状態、効果、評価器を共有する。`each_successor`、`eval`、`find_violation` が同じ誤りなら、計算し直した結果も同じ誤りになる。ビルダーが言語の意味と違う遷移系を返したとき、閉包はそれを通す。[局所検査](/blog/2026/rdra-ish-deep-local-check/)が `Core₀` で結ぶのはこちらの側であり、閉包の代わりにはならない。局所検査は探索器のステップそのものを証明していない。

対称性の実行は `BfsCone::of_orbits` が作り、`closure_of` を呼ばない。閉包の初期値は未検査のまま残る。軌道が閉じていることは、この段では見ない。設計メモは次の段に、各後続の正準形が貯まっていることの検査を置く。正準化そのものが規則を保つことは、その段の外である。

他の円錐を覆うという宣言も、閉包は見ない。覆う側の変数と検査が、覆われる側を含むことは、報告の時点で計算し直していない。

証明器の `proved` は別の道である。メモリ上限で止まり、違反が無く、円錐の状態規則がすべて証明されているとき、円錐は `Proved` になり `ok` を出す。`after` を含む円錐は、証明がそれを述べないので未決定のままである。この道は閉包を通らない。

`v4.0.0` では、この道にも実行時の検査が付いた。証明が残した式の集合、つまり証明した規則と使った補題を、評価器が探索済みの状態の上でもう一度読む。1インスタンスでは、その集合が帰納的であることを、z3を使わずに探索器のステップで確かめる。どちらかが破れたら、証明は何も証明しない。ツールの欠陥として `tool_error` で終わる。メモリ上限で止まった円錐を証明で決めるのは、集合のどの式も、少なくとも1つの探索済みの状態で読まれたときだけである。読まれていない式があれば、その円錐は `not decided by proof` になる。1インスタンスを超えたところでは、z3が `unsat` と答えること、符号化が探索器のステップを包含することは、いまも証明器の側の仮定である。

設計メモは、閉包の先に、対称性のもとでの閉包と、覆いの再検査や評価器に頼らない規則の節を並べる。この2つは `v4.0.0` でも計画のままである。実装されているのは、完走した通常の安全性円錐に対する5つの節と、上限と、失敗をツールの欠陥にする経路、それに上で述べた証明側の検査である。

## 6. まとめ

<!-- derived-from #3-5つの節 -->
<!-- derived-from #5-閉包が通しても残るもの -->

安全性の `ok` は2つのことを言う。貯めた状態は到達状態のすべてであり、合格させた規則はその状態の上で成り立つ。完走した通常実行の検査は、状態表と辺リストを読まずに、後続を計算し直す。見るのは初期状態、閉包、重複、規則、`after` である。どれかが欠けたら、それはモデルの反例ではなく、ツールの欠陥である。

上限を超えた完走は、注記を付けたまま `ok` になる。対称性の実行と、証明で決めた円錐は、この検査を通らない。閉包が通しても、ビルダーと評価器の共有した誤りは残る。

## 出典

- `crates/rdra-ish-core/src/lifecycle/explore/closure.rs`
- `crates/rdra-ish-cli/src/verify/bfs.rs` の `BfsCone::of`、`closure_of`、`module_verdict`、`verdict`
- `crates/rdra-ish-cli/src/verify/end.rs` の閉包失敗の集計
- `crates/rdra-ish-core/src/lifecycle/prove/explored.rs` の `kept_faults` と、`prove/encode/inductive_tv.rs` の `inductive_faults`
- `crates/rdra-ish-cli/src/verify/bfs.rs` の `decided_by_proof`
- `docs/design/positive-verdicts.md`
- 公開ドキュメントの [N1](/projects/rdra-ish/theory/native/#n1-bfs) と [N5](/projects/rdra-ish/theory/native/#n5-状態規則と-always)

木は `v4.0.0` のタグである。`CLOSURE_STATES`、`CLOSURE_MOVES`、上限超過時の注記、失敗時の `tool_error` は、ソースで確認した。patent-opsとoidc-authの所要は、`docs/design/positive-verdicts.md` が2026年11月29日に記録した測定であり、本稿では測り直していない。
