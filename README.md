# kedamaru

サンリオ、ドラゴンボール、ONE PIECEの編みぐるみキットのお店と管理画面です。商品は自分で編むキットのみです。Next.js App Router、Cloudflare Workers、D1、R2、Stripe Checkout を使用します。

## 公開テスト環境

- [ユーザー画面](https://kedamaru.astral-oripa-game.workers.dev/)
- [管理画面](https://kedamaru.astral-oripa-game.workers.dev/admin)

公開テスト環境は Stripe のテストモードを使用し、アップロード画像は D1 に保存します。

## ローカルで起動

Node.js 24 以上と npm が必要です。

```sh
npm ci
npm run db:local
npm run dev
```

- [お店](http://localhost:3000/)
- [管理画面](http://localhost:3000/admin) のデモパスワードは `kedamaru-demo` です。変更するには `.dev.vars` に `ADMIN_PASSWORD` を設定します。
- 商品と毛糸の初期データは D1 のマイグレーションに含まれます。デモ注文・相談は `db:local` でローカルだけに追加されます。各商品の販売価格、開始在庫、写真、公開状態は管理画面から更新できます。
- 決済はクレジットカードのみです。`.dev.vars` に Stripe のテストモード用 `STRIPE_SECRET_KEY` を設定すると Stripe Checkout が開きます。カード入力は Stripe の画面で行います。
- Webhook も検証する場合は、`stripe listen --events checkout.session.completed,checkout.session.expired --forward-to localhost:3000/api/stripe/webhook` を実行します。表示された署名用シークレットを `.dev.vars` の `STRIPE_WEBHOOK_SECRET` に設定してサーバーを再起動します。ローカル環境では、完了ページから Stripe API を照会して支払いを確認することもできます。
- 編み方動画を表示するには `.dev.vars` に `VIDEO_BASE_URL=https://...` を設定して、配信先に `basics-1.mp4` から `basics-7.mp4` を配置します。動画の有無にかかわらず、段数カウンターと編み方の相談を使えます。
- Worker の実行環境で確認する場合は、`npm run db:local` の後に `npm run preview` を実行します。プレビューもローカルの D1 と R2 を使用します。

## Cloudflare へのデプロイ

Terraform が D1、R2、必要に応じて Workers の独自ドメインを管理します。OpenNext が Worker と静的ファイルをビルドし、Wrangler がアップロードします。Terraform の出力から本番用 Wrangler 設定を生成します。シークレットは Terraform の state とリポジトリに含めず、Worker secrets として登録します。

1. R2 を使う場合は Cloudflare アカウントで有効にします。利用できない場合は Terraform の `use_r2 = false` を設定し、画像を D1 に保存できます。D1、Workers、および利用する場合は R2 の管理権限があるアカウントの API トークンを `CLOUDFLARE_API_TOKEN` に設定します。独自ドメインを使う場合は対象ゾーンの権限も追加します。
2. `infra/terraform.tfvars.example` を `infra/terraform.tfvars` にコピーし、アカウント ID と公開 URL を設定します。独自ドメインを紐づける `custom_domain` は、初回デプロイの後に設定します。
3. インフラを作成し、DB にマイグレーションを適用してから Worker をデプロイします。

   ```sh
   terraform -chdir=infra init
   terraform -chdir=infra apply
   node scripts/cloudflare.mjs migrate
   npm run deploy
   ```

4. Stripe ダッシュボードで、公開 URL の `/api/stripe/webhook` を宛先として次のイベントを登録します。`checkout.session.completed` と `checkout.session.expired`。
5. Stripe の Checkout 設定で Apple Pay と Google Pay をオフにすると、Stripe 側の決済画面もカード番号入力だけになります。Link はアプリ側から非表示にしています。[Stripe の支払い方法設定](https://dashboard.stripe.com/settings/payment_methods)
6. Worker のシークレットを登録します。本番で実際に販売する場合は Stripe のライブモード用キーおよびライブモード用 Webhook シークレットを使用します。

   ```sh
   npx wrangler secret put ADMIN_PASSWORD --config wrangler.production.json
   npx wrangler secret put STRIPE_SECRET_KEY --config wrangler.production.json
   npx wrangler secret put STRIPE_WEBHOOK_SECRET --config wrangler.production.json
   ```

7. 独自ドメインを使う場合は、`custom_domain` を設定してもう一度 `terraform -chdir=infra apply` を実行します。初回デプロイから公開 URL が変わった場合は、`site_origin` も更新し、`npm run deploy` を再実行して Stripe の Webhook 宛先を更新します。公開前に送料、返品条件、事業者情報、プライバシーポリシーを確認し、実際の店舗情報を `app/(shop)/info/[topic]/page.tsx` に反映します。出荷時の送り状は管理画面から宛先を印刷できます。

デフォルトの送料は550円、商品代金6,600円以上は送料無料です。ギフト包装は330円です。変更する場合は `lib/model.ts` を編集します。

## 商品の完成イメージ

商品詳細で「AIで生成した完成イメージ」と表示している画像は、組み込み画像生成で制作しました。素材の配置先は `public/art/generated-kits/` です。プロンプトは各キャラクターについて、手編みの編みぐるみを1体だけ正方形の中央に配置し、綿糸の編み目と刺しゅうの表情が見えるスタジオ商品写真風にするものです。背景は透過、照明は正面からの柔らかい自然光とし、文字やパッケージは加えていません。

## 確認コマンド

```sh
npm run typecheck
npm run test:coverage
npm run build:worker
terraform -chdir=infra fmt -check
terraform -chdir=infra validate
```

決済のカバレッジは、価格計算、注文API、Stripe Webhook・照合、注文フォーム、決済確認について、ファイルごとに文・分岐・関数・行の100%を検査します。Stripe通信はテストで差し替え、D1の在庫処理はSQLiteでマイグレーションを読み込んで検証します。レポートは `coverage/index.html` に出力されます。

[Cloudflare Workers の Next.js ガイド](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/) · [Stripe Checkout の支払い確認](https://docs.stripe.com/checkout/fulfillment)
