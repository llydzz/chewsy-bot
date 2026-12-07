# CHEWSY Messenger Bot 🍪

Auto-reply bot para sa Messenger ng CHEWSY page. Sumasagot ito gamit ang Claude (AI), base lang sa `knowledge.md` (prices, flavors, delivery, payment, order form).

**Ano ang ginagawa nito**
- Sumasagot sa Taglish sa mga nagme-message sa page.
- Ipinapadala ang eksaktong order form kapag gusto nang um-order.
- Kapag kumpleto na ang form: "Noted po! Hihintayin po namin ang confirmation ng admin at payment details." tapos **titigil na ang bot** sa customer na iyon para ikaw na ang sumagot.
- Titigil din ang bot (handoff) kapag galit ang customer, may tanong na wala sa knowledge base, nagpadala ng payment screenshot, o humingi ng tao.
- Kapag ikaw mismo ang nag-reply sa Page Inbox, titigil din ang bot sa customer na iyon.
- Naka-log ang bawat handoff sa `handoffs.log` at sa logs ng hosting.

---

## ⚠️ Basahin muna: dalawang mahalagang bagay

1. **Development mode vs Live mode.** Habang "Development mode" ang Meta app mo, ang bot ay sasagot **lang sa mga taong may role sa app** (ikaw, at mga idinagdag mong Tester). Para sumagot sa **lahat ng customer**, kailangang i-set sa **Live mode** at kadalasan ay kailangan ng **App Review** ng Meta para sa `pages_messaging` (Advanced Access). Minsan hinihingi rin nila ang Business Verification. Hindi ko ito na-test sa totoong page, at nagbabago ang rules at screens ng Meta, kaya sundin kung ano ang ipinapakita ng Meta sa screen mo. Magandang unang gawin: i-test muna sa Development mode (Step 8), tapos mag-apply ng review.
2. **Walang review na kailangan sa alternative:** may built-in na "Automated responses" / "Instant reply" sa Meta Business Suite Inbox (Facebook mismo). Hindi ito AI pero walang review at libre. Pwede itong backup kung matagalan o ma-reject ang review.

---

## Ano ang kailangan mo
- Facebook account na admin ng CHEWSY page (meron ka na ✅)
- Anthropic API key (para sa Claude): https://console.anthropic.com → mag-sign up → **Billing** (maglagay ng ilang dollars) → **API Keys** → Create Key. Kopyahin agad, isang beses lang ipinapakita. Mura ito: ilang piso lang ang kada daan na chat.
- Libreng account sa GitHub (https://github.com) at sa Render (https://render.com)

## Step 1: Subukan muna sa laptop (optional pero maganda)
Kailangan ng Node.js 18+ (https://nodejs.org, i-download ang LTS).
1. Buksan ang folder na ito sa Terminal/Command Prompt.
2. Gumawa ng file na `.env` (kopyahin ang `.env.example`) at ilagay ang `ANTHROPIC_API_KEY=...`
3. I-type: `node chat-test.js`
4. Mag-chat na parang customer ("magkano cookies?", "gusto ko mag-order", "galit ako sa order ko"). Makikita mo ang sagot ng bot at kung kailan ito nag-handoff. Walang Facebook na kailangan dito.
5. Libreng offline checks (walang key): `node --test test.js`

## Step 2: Gumawa ng Meta app
1. Pumunta sa https://developers.facebook.com at mag-login gamit ang account na admin ng page. Kung first time, i-click **Get Started** at kumpletuhin ang registration.
2. **My Apps → Create App**.
3. Ilagay ang app name (hal. "CHEWSY Bot"), email. Sa use case, piliin ang **Other / Business** at type na **Business** (o ang option na may "Messenger" / "Engage with customers on Messenger"). Kung may lumabas na ibang pangalan ng options, piliin ang pinakamalapit sa Messenger.
4. Sa dashboard ng app, hanapin ang **Messenger** (o "Add product → Messenger → Set up").

## Step 3: Ikonekta ang CHEWSY page
1. Sa **Messenger → API settings** (Messenger API Settings), hanapin ang **Generate access tokens** / **Add or remove Pages**.
2. Piliin ang **CHEWSY page** at i-allow lahat ng permissions.
3. I-click ang **Generate token** sa tabi ng page. **Kopyahin ang token** → ito ang `PAGE_ACCESS_TOKEN`. Itago, parang password ito.
4. Sa **App settings → Basic**, i-click ang **Show** sa **App Secret** → ito ang `APP_SECRET`.

## Step 4: I-upload ang bot sa GitHub
1. Sa github.com: **New repository** → name `chewsy-bot` → **Private** → Create.
2. I-click **uploading an existing file** → i-drag ang lahat ng files sa folder na ito (`bot.js`, `server.js`, `knowledge.md`, `package.json`, `README.md`, atbp).
3. ❌ **HUWAG i-upload ang `.env`** (naglalaman ng secrets). Ligtas na i-upload ang `.env.example`.
4. **Commit changes**.

## Step 5: I-host sa Render
1. Sa https://render.com: Sign up gamit ang GitHub.
2. **New → Web Service** → piliin ang `chewsy-bot` repo.
3. Settings: **Runtime: Node**, **Build Command:** `npm install` (o iwanang blank), **Start Command:** `node server.js`.
4. Sa **Environment Variables**, idagdag ang mga ito:
   | Name | Value |
   |---|---|
   | `ANTHROPIC_API_KEY` | key mula sa Anthropic |
   | `PAGE_ACCESS_TOKEN` | token mula sa Step 3 |
   | `APP_SECRET` | app secret mula sa Step 3 |
   | `VERIFY_TOKEN` | gumawa ka ng sariling password, hal. `chewsy-bot-2026-xyz` |
   | `ADMIN_KEY` | isa pang sariling password (para sa admin links) |
5. **Create Web Service**. Hintayin hanggang "Live". Kopyahin ang URL, hal. `https://chewsy-bot.onrender.com`. Buksan ito sa browser: dapat lumabas ang "CHEWSY bot is running 🍪".

**Tungkol sa gastos:** Ang **libreng** Render plan ay *natutulog pagkalipas ng ~15 minutong walang gumagamit*, kaya ang unang message ay maaaring ma-delay ng halos isang minuto, at puwedeng mawala ang listahan ng naka-pause na customers kapag nag-restart. Okay para sa testing. Para sa totoong negosyo, mas maganda ang bayad na plan (mga $7/buwan sa Render, o Railway na may kaparehong presyo; tingnan ang kasalukuyang presyo nila).

## Step 6: Ikonekta ang webhook sa Meta
1. Sa Meta app → **Messenger → API settings → Configure webhooks** (o **Webhooks**).
2. **Callback URL:** `https://chewsy-bot.onrender.com/webhook` (palitan ng URL mo, at **may `/webhook` sa dulo**).
3. **Verify token:** ang parehong `VERIFY_TOKEN` na nilagay mo sa Render.
4. **Verify and Save**. Kung pumasa, ayos! Kung hindi: tingnan kung "Live" ang Render at pareho ang verify token.
5. **Subscribe** ang page at lagyan ng check ang webhook fields: `messages`, `messaging_postbacks`, at `message_echoes` (ang echoes ay para malaman ng bot kapag ikaw ang nag-reply).

## Step 7: (Mahalaga) I-on ang Messenger bot sa Page Inbox
Sa Page settings, siguraing ang app ang may hawak ng messages (Page Settings → Advanced messaging / Messaging → "Connected apps" / Handover). Kapag may "Primary receiver" setting, piliin ang app mo. Iba-iba ang itsura nito depende sa update ng Facebook.

## Step 8: Test
1. Sa Meta app → **App roles → Roles**, i-add ang sarili mo (admin ka na) o ang kaibigan bilang **Tester** at ipa-accept sa kanila.
2. Mula sa **ibang** Facebook account na may role sa app, mag-message sa CHEWSY page: "hi", "magkano cookies?", "gusto ko mag order".
3. Dapat sumagot ang bot. Tingnan ang **Logs** sa Render kung hindi.

## Step 9: Pagpapa-live para sa lahat ng customer
1. **App settings → Basic**: ilagay ang Privacy Policy URL, category, atbp.
2. **App Review → Permissions and Features**: i-request ang `pages_messaging` (Advanced Access). Maghanda ng maikling screencast na nagpapakita ng chat sa page, at ipaliwanag na ito ay auto-reply para sa sarili mong negosyo.
3. Kapag na-approve, i-switch ang app sa **Live**.

---

## Araw-araw na paggamit
- **Pag-edit ng prices/flavors/rules:** buksan ang `knowledge.md` sa GitHub (✏️ icon), baguhin, **Commit**. Magre-redeploy ang Render. Ang bot ay gagamit lang ng nakasulat doon.
- **Kapag nag-handoff ang bot:** titigil ang bot sa customer na iyon (hanggang 12 oras, puwedeng baguhin sa `PAUSE_HOURS`; `0` = hanggang i-on mo ulit). Tingnan ang Render **Logs** para sa linyang `HANDOFF` (kasama ang order message kapag kumpleto). Magre-reply ka sa Page Inbox gaya ng dati.
- **Para i-on ulit ang bot sa customer:** buksan sa browser
  - listahan ng naka-pause: `https://URL-MO/admin/paused?key=ADMIN_KEY`
  - i-on para sa isa: `https://URL-MO/admin/resume?key=ADMIN_KEY&user=ID` (ang ID ay nasa listahan)
  - i-on para sa lahat: `.../admin/resume?key=ADMIN_KEY&user=all`
- **Gastos sa AI:** makikita sa console.anthropic.com → Usage. Maglagay ng spending limit doon.

## Ano ang HINDI ko na-verify
Hindi ko na-test ang bot sa totoong Facebook page o sa totoong Claude API (wala akong access sa mga ito). Ang na-test ko:
- ✅ Offline unit tests (8 pasado): pagbasa ng knowledge base, eksaktong order form at confirmation text, handoff tags, history, signature check.
- ✅ Simulated webhook: verification, pag-reject ng maling signature, pagpapadala ng reply, pag-pause pagkatapos ng handoff (gamit ang pekeng Claude at pekeng Facebook).
- ❓ Hindi pa na-test: totoong Meta setup, totoong pagsagot ng Claude (kaya subukan ang `node chat-test.js` at ayusin ang mga salita sa `knowledge.md` kung kailangan), App Review, at ang mga screen at pangalan ng buttons sa Meta/Render (maaaring iba na sa nasa itaas).
- Ang echo-detection (pag-pause kapag ikaw ang nag-reply) ay depende sa `message_echoes`, at hindi pa nasubukan nang live.

## Seguridad
Huwag ibahagi o i-upload ang `.env`, Page token, App Secret, o Anthropic key. Kapag nalantad ang isa, i-regenerate agad. Beripikado ng bot ang signature ng bawat request mula sa Meta (kaya hindi basta-basta makakapag-pekeng message).

## Mga file
- `knowledge.md`: i-edit ito para sa prices at rules
- `bot.js`: utak (Claude + handoff logic) · `server.js`: Facebook webhook · `chat-test.js`: test chat sa terminal · `test.js`: offline tests
