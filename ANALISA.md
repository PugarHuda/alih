# Analisa ETHGlobal Agentic Markets (3–10 Des 2026)

Sumber utama: halaman event ETHGlobal (dibaca via browser 2 Des 2026), docs sponsor, X/newsletter, repo Batas lokal.
Semua jam di bawah sudah dikonversi ke **WIB**.

---

## 1. Fakta inti

| Item | Detail |
|---|---|
| Format | Async online. Peserta 800+, 10+ protocol, 29+ workshop |
| Total prize | $50.000: Hedera $15k, Uniswap $5k, ENS $5k, Tachi $1.75k, sisanya Finalist |
| **Deadline apply** | **Kam 3 Des 00:00 WIB**. ⚠️ Cek dashboard, apakah kita sudah di-approve? |
| Hacking mulai | Jum 4 Des 00:00 WIB (Opening Ceremony, Kartik Talwar) |
| **Deadline submit** | **Sen 7 Des 00:00 WIB** (= Min 6 Des 12:00 EST). Telat = ditolak. **Efektif ±72 jam** |
| Judging | R1 async: Sen 7 Des 03:00. R2 live: Sel 8 Des 00:00 |
| Closing | Jum 11 Des 00:00 WIB |
| Tim | 1–5 orang |
| Partner prize | **Maks 3 partner**. Partner dengan banyak track tetap dihitung 1, dan kita eligible untuk semua track-nya |

### Track peserta (baru 2026)
- **Classic (From Scratch)**: repo kosong. Kode project sebelumnya **dilarang**, hanya library publik/starter kit. Project lama yang masuk Classic **tidak eligible partner prize maupun finalist**.
- **Extend Open Source**: lanjutkan repo OSS yang **kita maintain sendiri**.
- **Ship a Feature**: fitur baru di produk private, dirilis open source.
- Continuity wajib mendokumentasikan apa yang sudah ada sebelumnya dan apa yang baru. Track-nya harus **dipilih saat apply**.

### Jadwal workshop (WIB)
| Waktu | Sesi |
|---|---|
| Rab 2 Des 20:00 | Hedera x Claude Code: AI Skills for Hackathon Builders (Jake Hall) |
| Kam 3 Des 02:30 | 402 Reasons Your AI Agent Needs a Wallet (BuidlGuidl, Kevin Jones) |
| Kam 3 Des 21:00 | How to Navigate the Uniswap Stack (Angela Ocando) |
| Kam 3 Des 22:00 & Jum 01:30 | Brainstorm & Team Formation (Pascal Rüger) |
| Jum 4 Des 22:00 | **ENSv2: Identity for Apps, Agents & Beyond (Prem Makeig + Kevin Krone)**. Wajib ikut |
| Sab 5 Des 01:00 | Project Feedback Session (2 jam). Pakai untuk minta feedback |

### Juri, speaker, mentor
- **Prem Makeig** (Unruggable, premm.eth): co-author ENSIP-25/26/28/31, pembuat Unruggable Gateways (ENSv2, CCIP-read), co-host ENS×AI working group (t.me/ensxai, tiap Rabu). Juri kunci ENS. Kemungkinan menilai ketepatan memakai ENSIP agen-nya.
- **Kevin Krone** (ENS)
- **Jake Hall** (Hedera DevRel; sebelumnya membawakan "Vibe Code on Hedera")
- **Angela Ocando** (Uniswap Foundation, Dev Community Lead)
- **Kevin Jones** (BuidlGuidl, x402)
- **Kartik Talwar** (co-founder ETHGlobal; penulis konsep Continuity), **Pascal Rüger** (ETHGlobal)
- **Göksu Alçınkaya** (Poliviz), **Julio Cruz** (PerkOS: infra agen untuk identity, x402 `@perkos/service-x402`, ERC-8004)

### Kriteria juri finalist (bobot sama)
Technicality · Originality · Practicality · Usability (UI/UX/DX) · WOW factor.
R1 async menyaring sekitar 20% teratas ke live judging. Live judging: 4 menit demo + 3 menit Q&A.
Mayoritas prize async justru jatuh ke project yang **tidak** masuk live judging. Hasil R1 tidak memengaruhi partner prize.

### Aturan submission yang sering bikin gugur
- Video **2–4 menit**, minimal 720p. **Dilarang** dipercepat, musik + teks tanpa suara, rekaman HP, atau **TTS/AI voiceover**.
- Repo GitHub dengan histori commit wajar. Satu commit besar bisa DQ.
- **AI tools**: wajib dicatat di submission (file/bagian mana yang dibantu AI). Kalau pakai spec-driven (Kiro/spec-kit/OpenSpec), **semua spec, prompt, dan planning wajib di-commit**. Project yang hampir seluruhnya dibuat AI bisa tidak eligible.
- Setiap partner prize minta penjelasan integrasi dan feedback di form.

---

## 2. Prize per sponsor, beserta syarat persisnya

### Hedera ($15k, dihitung 1 partner, eligible untuk semua track-nya)
**💰 Most Profitable Agent: $7k (4k/2k/1k)**
- Agen punya **akun Hedera sendiri** yang **menerima minimal 1 pembayaran untuk pekerjaan** dan **membayar minimal 1 input-nya sendiri** (inference/data/compute).
- **Ledger revenue & cost** selama periode demo, transaksinya bisa dilihat di HashScan.
- Revenue **harus dari pihak selain builder**. Wallet sendiri tidak dihitung.
- Repo publik dengan README (setup, arsitektur, **model ekonomi**), video ≤5 menit.
- Extra: mainnet, **dibayar agen tim lain selama hackathon**, ledger di HCS, discoverable via **UCP** atau directory, identitas ERC-8004 atau HCS-14.

**🧠 Smartest DeFi Agent: $7k (4k/2k/1k)**
- AI agent yang memutuskan **dan mengeksekusi** minimal 1 aksi DeFi di Hedera testnet/mainnet (trade, order, deposit, repay, vote).
- README menjelaskan cara agen mengambil keputusan. Video ≤5 menit.
- Dinilai dari **kepintaran dan kegunaan agen**, bukan profit.
- Extra: data live (oracle/news/onchain), **guardrail** (spending limit, approval manusia), **audit trail di HCS**, multi-agent, **bayar data via x402**, ERC-8004/HCS-14.

**♻️ Built on Hedera: $1k (hanya Continuity, dibagi rata)**. Project Hedera lama yang dilanjutkan secara substantif. README harus memisahkan lama vs baru.

### ENS ($5k)
**🤖 Best Integration of AI Agents with ENSv2: 2k / 1.5k / 1k / 500**
- ENS harus **jelas meningkatkan identitas atau discoverability agen**, bukan kosmetik.
- Nama agen **terdaftar di Sepolia atau Mainnet dan resolve**. **Bonus kalau Mainnet.**
- Demo fungsional, **tanpa nilai hard-coded**.
- **Wajib link live demo. Video saja tidak lolos.**
- Ide dari sponsor: armada agen sebagai **subtree namespace** (spawn agen baru, atau **loop evolusioner yang memangkas agen lemah lalu menumbuhkan ulang**), **Enhanced Access Control** untuk mendelegasikan hak edit record tertentu ke agen, endpoint **MCP/A2A** di record, link ke **registry agen onchain** (ERC-8004), daftar akun yang dioperasikan beserta **signed consent**, **preferensi pembayaran**.
- Docs: ENSIP-25 (agent-registration), ENSIP-26 (agent-context, `agent-endpoint[mcp|a2a|web]`), ENSIP-28 (owned accounts + EIP-712 consent), ENSIP-31 (`payment-preference`), ENSv2, `ens-cli` (punya mode MCP).

### Uniswap Foundation ($5k)
- **Build with Uniswap: $3k (1.5k/1k/500)**, ditambah **versi Continuity $2k (1k/1k)**. Kompetisi Continuity kemungkinan sedikit.
- Boleh pakai bagian stack mana pun: Trading API, v2/v3/v4, **v4 hooks**, CCA, tooling.
- Wajib: repo open source, **FEEDBACK.md**, isi **form https://developers.uniswap.org/hackathon-feedback** (minta Telegram handle), dan README yang menunjuk ke kontrak/baris kode integrasinya.
- Testnet Trading API: Sepolia (11155111), Unichain Sepolia (1301), Base Sepolia (84532). UniswapX tidak tersedia di testnet.
- Nilai plus: header `X-Agent-Info: {"decision_origin":"autonomous",...}` (agent attribution). Ada skill Claude Code `Uniswap/uniswap-ai`.

### Tachi ($1.75k: 1k/500/250)
- Deploy kontrak di **Tachi Bitcoin Signet** dan tunjukkan flow E2E. Ide: x402 A2A (bayar pakai test ERC-20), ERC-8004 discover-and-hire, guarded DeFi (tunjukkan aksi yang diizinkan **dan** yang ditolak).
- Chain id `0x54434849`, EVM **Cancun** (set `evm_version="cancun"`), RPC `https://rpc-signet.tachibtc.com`, explorer `signet.tachibtcscan.com`. Belum ada BTC native di kontrak.
- **Friksinya tinggi**: tidak ada faucet (harus lewat Taurus vault), deploy via SDK. Kompetisinya kemungkinan sangat sedikit. Tanyakan faucet di Telegram sejak awal.

### Finalist (top 10)
Solo 250 USDC. 2 orang 250 + 250 travel per orang. 3–5 orang **1.000 USDC + 500 travel per orang**. Ditambah AWS $10k, hoodie, diskon Plus.
→ Tim 3 orang lebih menguntungkan secara finansial kalau tembus finalist.

---

## 3. Pelajaran dari pemenang sebelumnya

**ENS @ ETHOnline 2026 (Best Use of ENSv2)**: 1. Herit (subname ENSv2 sebagai slot ahli waris + liveness + World ID), **2. Batas (kita)**, 3. Verdict.eth (profil aset tokenized + permission terbatas untuk agen). Ada juga SoulVault di track Continuity ENS.
Polanya: **semua pemenang memakai mekanik khas ENSv2 (subname sebagai slot izin, role EAC, expiry) sebagai inti produk.** Record profil saja tidak cukup.

**ENS @ NYC 2026 (AI agents)**: AgentIndex (insight ERC-8004), Skillname (discovery skill via ENS).

**Hedera**: pemenang agentic hampir selalu memenuhi tiga hal: x402 live via Blocky402, agen konsumen kedua, dan audit trail di HCS. Contragent (agen trading yang mencatat setiap langkah reasoning ke HCS) adalah template terdekat untuk Smartest DeFi. Rebalanced (agen DeFi yang bayar x402 untuk data yield) juga mirip. Pemenang ETHOnline 2026: Inklink (x402). Bounty x402 Sep 2026: Pinout, Tally, Xorv, Qisma, Mystic.

**Uniswap**: Zuno (4 agen berdebat sebelum rebalance LP v4; matematika dikerjakan kode deterministik), Moai (keeper LP dengan satu tanda tangan EIP-712, allowlist, expiry 30 hari), Sentinel (stop-loss agent). Polanya: **eksekusi nyata via API + guardrail + bukti integrasi yang menunjuk ke baris kode.**

**Agentic Ethereum 2025** (event async agen sebelumnya): finalis memadukan eksekusi onchain nyata, guardrail atau review manusia, dan multi-agent.

> Daftar lengkap pemenang ETHOnline 2026 (hasil scraping showcase) ditambahkan di §7 setelah selesai.

---

## 4. Kenapa Batas menang ENS (juara 2): polanya

Batas adalah agen market-maker di 1inch Aqua yang dibatasi **mandat** (cap, floor, expiry). Mandat di-enforce di dalam settlement (opcode SwapVM `0x21`). **Kill switch-nya berupa subname ENSv2** `agent.batas.eth` yang expiring, soulbound (`ROLE_CAN_TRANSFER_ADMIN` ditahan), dan revocable (grantor memegang `ROLE_UNREGISTER`). Opcode `0x22 MandateName` membaca registry ENS **setiap settlement**: kalau nama dicabut, swap **semua pemanggil** revert dengan `MandateNameNotHeld`.

Alasan kemungkinan menang:
1. **ENS load-bearing di chain.** Kalau ENS dicabut, sesuatu yang nyata gagal, dan demonya menunjukkan revert. Ini menjawab kriteria "bukan kosmetik" secara literal.
2. **Setiap fitur ENS yang disebut di halaman prize dapat baris sendiri** di SUBMISSION (registry subname sendiri, EAC, PermissionedResolver, wildcard, alias, agents-as-namespaces), lengkap dengan link tx.
3. **Dua agen dengan namespace masing-masing**, ERC-8004 di-link dua arah via ENSIP-25.
4. **Tidak ada hard-code**: resolve live per request, plus demo revoke → refuse → re-grant di Sepolia.
5. **Memakai kosakata juri.** PLAN.md mempelajari postingan juri ENS ("agents as namespaces", ERC-8004).
6. **Jujur**: matriks kompetitor, bagian "apa yang tidak dibatasi mandat", dan cerita bug.

Pola submission yang bisa dipakai ulang:
- **Satu angka terukur dari test** (83% vs 14%), dipakai sebagai pembuka video dan deskripsi.
- **Tabel requirement per prize**: kutip kalimat sponsor → tunjukkan file/tx/command yang memenuhinya.
- **`video/COVERAGE.md`**: setiap baris requirement dipetakan ke timestamp video. Ini pola paling berharga.
- **Test terhadap README** (`agent/readme.test.mjs`): setiap address dan tx di README dicek ke chain. Ditambah perbandingan bytecode deploy vs build.
- Script demo yang bisa dibuktikan (`killswitch.mjs --prove` dengan `verdict()`).
- Agen kedua dengan wallet sendiri yang discover → bayar → trade → kasih reputation.
- Video: narasi suara manusia di atas silent cut (TTS dilarang), opening langsung ke angka, caption "tx ~40s, trimmed" supaya terlihat tidak di-speed-up.

Pelajaran dari bug Batas (supaya tidak terulang):
- **Fork-test terhadap kontrak ENS asli.** Urutan struct `getState` salah, sementara mock-nya ikut salah, jadi semua test lulus padahal settlement live revert.
- Token id ENSv2 bersifat **mutable** (32 bit bawah adalah versi). Index berdasarkan labelhash.
- 106 dari 172 commit masuk di hari deadline. Angka yang ditulis tangan di README jadi basi, jadi generate lewat test.
- Hindari RPC publicnode (pakai ethpandaops). Jangan beri nama script npm `build` (Vercel akan menjalankannya).
- ⚠️ **Address ENSv2 Sepolia di repo Batas (beta Agustus/September) BERBEDA dengan deployment resmi saat ini** (contracts-v2 Sepolia 1 Okt 2026; mainnet aktif sekitar 27 Okt 2026). Pakai address dari docs.ens.domains/learn/deployments, misalnya ETHRegistrar `0xf633…a3d3`, UniversalResolverV2 `0x24e1…2d72`, VerifiableFactory `0xda70…2991`. Cek `getCode` dulu sebelum dipakai.

---

## 5. Rekomendasi strategi

### Keputusan 1: Classic atau Continuity?
- Prize ENS tidak berlabel continuity-only, tapi aturan umumnya bilang "eligibility varies". **Classic paling aman untuk ENS dan Hedera utama.** Konsep Batas boleh dipakai ulang, kodenya tidak (Batas sendiri juga ditulis ulang dari repo kosong).
- Kalau saat apply kita memilih Continuity (lanjutkan Batas), kita dapat akses ke Uniswap Continuity ($2k, 1k/1k) dan Hedera Built-on ($1k split). Tapi kalau ENS tidak menerima continuity, peluang di prize terbesar hilang. **Tanyakan ke ENS dan ETHGlobal di Discord sebelum memutuskan.**

### Keputusan 2: pilihan 3 partner
**Rekomendasi: Hedera + ENS + Uniswap.**
- Hedera dihitung 1 partner tapi membuka dua track $7k sekaligus.
- ENS: kita sudah terbukti menang dan paham ENSv2. Juri (Prem) adalah penulis ENSIP agen.
- Uniswap: syaratnya ringan (FEEDBACK.md + form) dan cocok sebagai venue eksekusi agen.
- Alternatif ketiga: **Tachi** (kompetisi sangat sedikit, tapi setup sulit dan hadiahnya kecil). Ambil hanya kalau Uniswap terasa dipaksakan.

### ⚠️ Ide di bawah GUGUR: sudah ada (lihat §8). Ide pengganti: "Agent Acquisition Market" di §8.
**"Darwinian agent fleet": armada agen trading yang hidup dan mati lewat ENSv2.**
1. `fleet.eth` (idealnya **mainnet** untuk bonus, mirror di Sepolia) memakai subregistry sendiri. Kontrak spawner memegang `ROLE_REGISTRAR|RENEW`.
2. Setiap strategi agen = subname `<strategi>.fleet.eth` yang expiring dan soulbound, dengan **PermissionedResolver per agen**. Gotcha: grant per key berlaku untuk semua nama di resolver yang sama.
3. Lewat EAC, agen **hanya boleh menulis** `agent-endpoint[mcp|a2a]` dan record kinerja/harga miliknya sendiri. Ia tidak bisa mengubah `addr`, `payment-preference`, atau registrasinya.
4. Record lengkap: ENSIP-26 context dan endpoint, ENSIP-25 ↔ ERC-8004 (diverifikasi dua arah), ENSIP-31 payment-preference, ENSIP-28 akun session + consent EIP-712.
5. Agen melakukan trade (**Smartest DeFi**) di SaucerSwap testnet (Hedera) dan/atau Uniswap Trading API (Sepolia/Unichain Sepolia, header `X-Agent-Info`). Ada guardrail via Hedera Agent Kit v4 `AbstractPolicy`, dan **audit trail keputusan di HCS** (`HcsAuditTrailHook`).
6. **Seleksi evolusioner**: agen dengan PnL terburuk di-`unregister` (dipangkas), pemenang men-spawn "anak" dengan parameter yang dimutasi. Semua kejadian terlihat onchain (`LabelRegistered`/`LabelUnregistered`). Ini persis ide yang disebut sponsor ENS.
7. **Monetisasi (Most Profitable)**: agen teratas menjual sinyalnya via **x402 di Hedera** (Blocky402), membayar inference/data sendiri via x402, ledger di HCS, discoverable via ENS + `/.well-known/ucp` + HOL Registry Broker. Revenue harus dari pihak lain, jadi **tawarkan endpoint ke tim lain di Discord sejak hari pertama**.
8. Pembeli/UI menemukan agen **hanya lewat ENS**: enumerasi subname, resolve via UniversalResolverV2, filter yang terverifikasi. Agen yang dipangkas langsung hilang dari market. Dengan begitu nol hard-code.
9. Angka hero yang bisa diukur oleh test, misalnya "fleet setelah N generasi vs strategi tunggal", atau "agen yang dipangkas = 0 trade setelah unregister".

Ini memenuhi: ENS (subtree, prune/regrow, EAC, MCP/A2A, ERC-8004, payment-preference), kedua track Hedera, dan Uniswap.

### Stack cepat (72 jam)
- `npx scaffold-hbar@latest --template x402` atau Next.js sendiri. Hedera Agent Kit v4 (`@hashgraph/hedera-agent-kit` 4.2.0 + `-ai-sdk`), `@hiero-ledger/sdk`.
- x402: `@x402/express` + `@x402/hedera` 2.33.0, facilitator `https://api.testnet.blocky402.com`, USDC testnet `0.0.429274`.
- Skill Claude Code: `hedera-dev/hedera-skills` (jalankan `hackathon-helper/validate-submission` sebelum submit), `Uniswap/uniswap-ai`, `ens-cli` (mode MCP).
- ERC-8004 di Sepolia dan Hedera testnet: Identity `0x8004A818…BD9e`, Reputation `0x8004B663…8713` (sudah terbukti di Batas; tidak ada untuk Hedera mainnet).
- Oracle: Pyth Hermes (HBAR/USD `0x3728e5…dfbd`). **Hindari Bonzo** (kena exploit oracle $9M, pool di-pause).
- Faucet: portal.hedera.com (100 HBAR/hari, akun developer auto-refill sampai 1000).

### Checklist submit
- [ ] Live demo URL (wajib untuk ENS), video 2–4 menit dengan suara asli, 720p+
- [ ] README: tabel requirement per prize → file/tx/HashScan, model ekonomi, cara agen memutuskan, bagian AI attribution
- [ ] FEEDBACK.md + form Uniswap
- [ ] Ledger revenue/cost (HashScan + topic HCS), bukti pembayaran dari pihak luar
- [ ] Nama ENS resolve (mainnet kalau bisa), tanpa hard-code
- [ ] Commit kecil-kecil sejak jam pertama. Commit spec/prompt kalau pakai spec-driven
- [ ] `readme.test` ala Batas: address/tx di README dicek ke chain
- [ ] Ikut ENS workshop (Jum 22:00) dan Feedback Session (Sab 01:00)

---

## 6. Link penting
- Event: https://ethglobal.com/events/agenticmarkets (prizes: `/prizes`, rules: `/info/details`)
- Rules ETHGlobal: https://ethglobal.com/rules · Continuity: https://x.com/ETHGlobal/status/2056399209767866682
- Hedera: docs.hedera.com · github.com/hashgraph/hedera-agent-kit-js · github.com/hedera-dev/hedera-skills · docs.hedera.com/solutions/tools/scaffold-hbar · blocky402.com · hedera.com/discord
- ENS: docs.ens.domains/ensip/{25,26,28,31} · docs.ens.domains/ensv2/overview · docs.ens.domains/learn/deployments · github.com/ensdomains/ens-cli · docs.ens.domains/building-with-ai · t.me/ensxai
- Uniswap: developers.uniswap.org (llms.txt) · developers.uniswap.org/hackathon-feedback · github.com/Uniswap/uniswap-ai
- Tachi: docs.tachibtc.com/evm · mcp-signet.tachibtc.com · t.me/+hyoDQk1mUxxjMTgy
- x402 BuidlGuidl: github.com/BuidlGuidl/x402-example · docs.scaffoldeth.io/build-with-ai/x402
- Repo Batas: `C:\Hackathons\ETH Online` · showcase: https://ethglobal.com/showcase/batas-ns7pr · live: https://batas-one.vercel.app

## 7. Pemenang ETHOnline 2026 (scraping 812 project showcase, 63 pemenang ditemukan; beberapa mungkin terlewat karena rate-limit)

**ENS – Best Use of ENSv2**: 1 Herit (warisan via subname + World ID) · **2 Batas (kita)** · 3 Verdict.eth (registry verifikasi RWA, di-enforce agen AI) · Runner-up **Capsule** (agen diluncurkan sebagai nama ENS dengan izin onchain, spending limit, dan recall) · Continuity: SoulVault (redaksi PII + rehydrate berbasis wallet)

**Hedera** (AI & Agentic Payments dibagi rata, Tokenization, Harness, Continuity):
- Agentic: Carpool (agen membeli riset yang sudah ada, penulis dibayar USDC) · AutoVoyage (agen travel bayar per-query HBAR x402) · Turnstile (analisis onchain pay-per-call, juga juara 2 The Graph)
- Tokenization: Facture (invoice = zero-coupon bond yang dihargai pasar) · Rialto (lending sekuritas tokenized tanpa oracle, HIP-1215 scheduled call) · **NameGate** (bond tokenized dengan subname ENSv2 sebagai lapisan KYC)
- Harness: Scenario Engine · Hanvil (Hedera lokal 10MB + harness agen + x402)
- Continuity: Aivy Quorum (asuransi gempa) · YourTurn 2.0

**Uniswap – Best Uniswap Stack Contribution**: 1 **LPToken.fun** (posisi LP v4 yang bisa diperdagangkan seperti token) · 2 Priime (platform vault) · Tare (mengukur apa yang sebenarnya diambil hook v4: 125.072 pengukuran yang bisa di-replay) · Otter (AMM tahan MEV: hook v4 + solver VCG) · ClosingBell (hook fee berdasarkan kalender bursa + Chainlink)

**Finalist ETHOnline 2026**: Tare, OpenBook (marketplace data untuk agen, uang kembali kalau data basi), ETH Arcade, Cordon (budget bersama tim AI), Petri (evolusi Darwinian untuk harness agen), OnchainRouter (OpenRouter untuk tool onchain via x402), Novi Corpus (badan hukum Wyoming untuk agen AI), LeekDIY hardware wallet

**Lain-lain yang relevan dengan agen**: Assay (deteksi reputasi palsu, Bazantic 3) · Covenant (pengawasan posisi lending dengan bond, dijual per evaluasi, The Graph 1) · Margit (marketplace repo privat untuk agen, Bazantic 1) · NotYet (otoritas agen terjadwal, Bazantic 1) · Ledgermind, Latch, Mandate, GhostKey, Harness (hak terbatas dan revocable untuk agen) · Sovereign (perjanjian privat antar agen, Chainlink) · Legwork (agen menyewa manusia terverifikasi)

**Pola pemenang 2026**:
1. Hampir semua pemenang agen fokus ke **pembatasan/otoritas agen** (Ledgermind, Latch, Mandate, GhostKey, Harness, Capsule, Batas). Ruang ini **sudah jenuh**.
2. Pemenang Uniswap memakai **v4 hook + pengukuran yang bisa direplay** (Tare: 125k pengukuran). Angka terukur menang lagi.
3. Pemenang Hedera agentic = layanan x402 yang nyata + HCS.
4. **Tidak ada pemenang yang mengaudit pendapatan agen atau membuat pasar akuisisi bisnis agen.** Ide Alih v2 tidak bentrok dengan pemenang mana pun. Yang terdekat: Assay (reputasi) dan Capsule (recall agen via ENS).


## 8. Cek kebaruan ide (3 Des 2026)

| Ide | Status | Bukti |
|---|---|---|
| Armada agen evolusioner (spawn/prune, mutasi strategi) | ❌ SUDAH ADA | DarwinFi (Synthesis, Uniswap V3 Base, 12 strategi turnamen Darwinian), SPAWN (Solana, DNA + mutasi ±20%), Darwin (ETHGlobal NY 2025), Petri (finalis ETHGlobal 2026), Darwin Agents, darwin-meme |
| Pembayaran sesuai preferensi di ENS | ❌ SUDAH ADA | ENSIO (HackMoney 2026, LI.FI), ENS PayLinks |
| v4 hook yang di-gate identitas agen | ❌ SUDAH ADA | Amino Hooks (slashing bond), Turing Swap (ETHOnline 2026), UniswapExeGuard, ens-intent-bus |
| Verifier atau direktori agen + subname ENS berbayar x402 | ❌ RAMAI | agent.domains, x402 Identity Hub (402bot.eth), AgentStamp, nexus agent-verification-api, Agent Tools |
| Identitas ENS untuk agen (subname, record, ERC-8004) | ⚠️ Umum, ini baseline | AGENSAI, Uniforum, Liqu, AgentIndex, Skillname, Ensemble |
| **Akuisisi atau suksesi agen yang bangkrut (bisnis agen dijual sebagai going concern)** | ✅ **Tidak ditemukan** | Pencarian "agent bankruptcy/acquisition/succession" dan "marketplace jual-beli agen + revenue history + transfer reputasi" tidak menemukan apa-apa. Yang mendekati hanya: NFT agen yang bisa diperjualbelikan (Based Agents, Awakend ERC-6551) dan marketplace untuk *menyewa* agen (8004market, Virtuals ACP, Agent Arena) |

Catatan: "tidak ditemukan" ≠ jaminan 100%. Pencarian showcase ETHGlobal dengan `?q=` hanya mencocokkan judul.

### Ide pengganti: Agent Acquisition Market ("agen tidak mati, tapi diakuisisi")
Masalahnya: prize Hedera sendiri menyebut agen yang "shuts down gracefully" saat saldonya habis. Kalau agen mati, nama, reputasi ERC-8004, pelanggan, dan endpoint-nya ikut hilang. Padahal bisnisnya masih bernilai.

1. **Agen bisnis di Hedera**: menjual layanan via x402 (Blocky402), membayar inference sendiri, dan mencatat buku besar revenue/cost di HCS. Ini memenuhi syarat **Most Profitable**.
2. **Deteksi distress**: runway dihitung dari ledger HCS (saldo ÷ burn rate). Kalau di bawah ambang, agen **listing dirinya untuk dijual**, lengkap dengan P&L yang terverifikasi di chain. Data yang dijual tidak bisa dipalsukan karena dibaca langsung dari HCS dan HashScan.
3. **Yang dijual adalah nama ENSv2-nya**: pelanggan dan agen lain membayar *ke nama*, jadi siapa pun yang memegang role operasional akan menerima revenue berikutnya. Settlement dilakukan atomik di kontrak (Sepolia):
   - pembeli bayar;
   - role EAC operator lama (`SET_ADDR`, `SET_TEXT` endpoint) **dicabut**, lalu diberikan ke operator baru;
   - `payment-preference` (ENSIP-31) dan `accounts` (ENSIP-28, consent EIP-712) diperbarui;
   - link **ENSIP-25 ↔ ERC-8004 di-attest ulang**.
   Spec ENSIP-25 sendiri memperingatkan bahwa record bisa *basi setelah nama ditransfer*. Kita menjadi implementasi pertama yang menangani kasus itu, dan penulis spec-nya (Prem) duduk sebagai juri.
4. **Agen penilai (valuation agent)** menghitung harga wajar dari ledger HCS (DCF sederhana atas revenue). Ia bisa bertindak sebagai bidder, dan bisa juga menarik fee broker x402 dari pihak lain. Ini memberi tambahan revenue untuk Most Profitable.
5. **Uniswap**: pembeli membayar dengan token apa pun, lalu di-swap via Trading API atau Universal Router di Sepolia ke aset yang diminta penjual (ENSIP-31). Ditambah FEEDBACK.md dan header `X-Agent-Info`.
6. **Angka hero**: misalnya "revenue agen sebelum vs sesudah akuisisi tidak terputus. Pelanggan yang membayar `x.eth` 5 menit setelah pengalihan sudah dilayani operator baru, dan operator lama ditolak (revert)."
7. Pola Batas dipakai ulang secara konsep: **nama sebagai tuas**. Dulu nama dipakai untuk *mencabut* hak, sekarang untuk *mengalihkan* hak, dan pengalihan itu di-enforce di chain.

## 9. Pemetaan ide ke primitive terbaru sponsor (dicek 3 Des 2026)

| Sponsor | Primitive terbaru | Status | Dipakai untuk |
|---|---|---|---|
| ENS | **ENSv2 di mainnet** (aktif ±27 Okt 2026), PermissionedRegistry + **Enhanced Access Control** | live, Sepolia + mainnet | Nama agen = bisnisnya. Akuisisi = cabut role operator lama, berikan ke pembeli (atomik) |
| ENS | **PermissionedResolver `grantSetterRoles`** (izin per record key) | live | Operator hanya boleh menulis `agent-endpoint[*]`, tidak bisa mengubah `addr`/payment |
| ENS | **ENSIP-24 data records** + **ENSIP-25/26/28/31** (draft, Nov 2026) | baru, implementasi sangat sedikit | 25: re-attest link ERC-8004 setelah akuisisi (menutup celah "stale after transfer" di spec). 26: context/endpoint. 28: akun operator + consent EIP-712/ERC-1271. 31: aset yang diminta penjual |
| ENS | UniversalResolverV2, `ens-cli` mode MCP | live | Buyer/UI resolve live. Agen mengelola record-nya sendiri via MCP |
| Hedera | **Agent Kit v4.2** (Okt 2026): `AbstractPolicy`, **`HcsAuditTrailHook` / `HolAuditTrailHook`** | live | Guardrail agen + audit trail keputusan di HCS |
| Hedera | **x402 Hedera exact scheme** masuk core x402. `@x402/hedera` **2.33 (1 Des 2026)** | live | Agen menjual layanan dan membayar inference |
| Hedera | **Blocky402**: ekstensi `bazaar` (discovery), `transferExecutor`, **`extra.splits` (multi-payee)** | live (splits: verifikasi) | **Earn-out**: setelah akuisisi, x402 ke nama itu otomatis dibagi, misalnya 90% operator baru dan 10% kreator lama selama N hari |
| Hedera | **HCS-14 UAID + HOL Registry Broker** | live (Draft standard) | Identitas dan discovery agen (bonus Most Profitable) |
| Hedera | Scheduled Transactions (long-term) | live | Jadwal handover / earn-out yang ditegakkan jaringan |
| Hedera | Hiero Hooks (HIP-1195) | ❌ belum di public network | Jangan dipakai |
| Hedera | Agent Accounts | ❌ early access (mainnet Q2 2027) | Sebut di roadmap saja |
| Uniswap | **CCA, Continuous Clearing Auction v2.1** (factory `0x000000001F26a0044BaA66024e7b6599c61963F8`, **ada di Sepolia**) + LiquidityLauncher/LBPStrategy (Sepolia) | live | **Price discovery akuisisi**: agen yang distress melelang "saham revenue"-nya via CCA. Proceeds menjadi runway, dan pemegang mayoritas mendapat role operator ENS |
| Uniswap | Trading API + **Agent Attribution `X-Agent-Info`** | live (Sepolia, Unichain Sepolia, Base Sepolia) | Bidder bayar pakai token apa pun, di-swap ke aset ENSIP-31 penjual |
| Uniswap | Smart Wallet **Calibur (EIP-7702)** | deployment Sepolia perlu dicek | Akun operator 7702, lalu consent ENSIP-28 via ERC-1271 |
| Uniswap | The Compact (resource locks) | ❌ tidak ada di testnet | Skip |
| Uniswap | Uniswap AI skills (`Uniswap/uniswap-ai`) | live | Tooling dev (catat di AI attribution) |

## 10. Peta LENGKAP primitive sponsor → Agent Acquisition Market

### Hedera (semua layanan inti)
| Primitive | Peran dalam ide |
|---|---|
| **Accounts + keys** (ECDSA, **threshold/KeyList**) | Setiap agen punya akun sendiri. Treasury bisnis agen memakai KeyList 2-of-3 (agen, operator, escrow), sehingga handover = **rotasi key akun** via `AccountUpdateTransaction` |
| **HBAR transfer + allowances** (HIP-336) | Agen membayar inference. Operator memberi allowance terbatas ke agen (spending cap) |
| **HTS** (fungible token, **custom fees**, KYC/freeze, association) | Token "revenue share" agen (HTS) dengan **custom fractional/fixed fee** sebagai royalti ke kreator lama (earn-out bawaan token). Freeze key milik escrow selama masa akuisisi |
| **HCS** (topics, submit key) | **Ledger revenue/cost** + audit keputusan agen + log listing/bid/handover. Topic memakai submit key (pelajaran Batas: tanpa submit key, record bisa dipalsukan) |
| **HSCS / EVM** (Solidity, Hashio relay, **system contracts HTS `0x167`**) | Kontrak escrow akuisisi di Hedera yang memindahkan token HTS via precompile |
| **Schedule Service** (long-term scheduled tx) | Deadline lelang dan **handover terjadwal**. Earn-out berakhir otomatis di tanggal yang dijadwalkan jaringan |
| **Mirror node REST** + **HashScan** | Valuasi dari histori transaksi. Ledger publik untuk juri |
| **x402 (exact scheme Hedera) + Blocky402** (`bazaar`, `extra.splits`) | Agen menjual layanan. Splits = pembagian earn-out per pembayaran |
| **Agent Kit v4.2** (plugins core, `AbstractPolicy`, `HcsAuditTrailHook`/`HolAuditTrailHook`, MCP) | Runtime agen + guardrail + audit trail |
| **HCS-14 UAID / HCS-10 / HOL Registry Broker** | Identitas dan discovery lintas protokol |
| ERC-8004 (Hedera testnet) | Reputasi yang ikut pindah saat akuisisi |
| ❌ Hiero Hooks HIP-1195, Agent Accounts | Belum di public network. Masuk roadmap |

### ENS (v1 dasar + ENSv2)
| Primitive | Peran |
|---|---|
| **.eth registration** (ETHRegistrar ENSv2, commit/reveal, bayar ERC-20) | `market.eth` = rumah semua bisnis agen (mainnet untuk bonus) |
| **Subnames + subregistry sendiri** (UserRegistry via VerifiableFactory) | Setiap bisnis agen = `<bisnis>.market.eth` |
| **Expiry / renew** | Listing dan masa earn-out = expiry. Bisnis yang tidak terjual dan tidak diperpanjang akan lapse |
| **EAC roles** (`REGISTRAR`, `UNREGISTER`, `RENEW`, `SET_RESOLVER`, `CAN_TRANSFER_ADMIN`) | **Akuisisi = transfer role, bukan sekadar transfer NFT.** Escrow memegang admin selama lelang |
| **Transfer token nama** (ERC-1155 ENSv2) | Final settlement ke pembeli |
| **PermissionedResolver** + `grantSetterRoles` per key | Operator hanya bisa mengubah endpoint. Escrow mengunci `addr`/payment selama lelang |
| **addr records multi-chain (ENSIP-9/11)** | Alamat pembayaran di Sepolia **dan Hedera (coinType EVM 296)** berpindah ke pembeli |
| **text records** + **ENSIP-26** (`agent-context`, `agent-endpoint[mcp/a2a/web]`) | Katalog layanan bisnis |
| **ENSIP-24 data records** + **ENSIP-31** `payment-preference` | Aset yang diminta penjual atau operator |
| **ENSIP-25** ↔ ERC-8004 | Re-attest setelah pindah tangan (celah "stale after transfer" di spec) |
| **ENSIP-28** owned accounts + consent EIP-712/ERC-1271 | Daftar akun yang dioperasikan bisnis (akun Hedera, wallet 7702). Consent ditandatangani ulang oleh operator baru |
| **contenthash** | Halaman "prospektus" bisnis (IPFS) yang tertanam di nama |
| **Reverse / primary name** | Akun agen menampilkan `<bisnis>.market.eth` di explorer dan UI |
| **Wildcard (ENSIP-10)** + **CCIP-read (ERC-3668)** | `<bisnis>.market.eth` resolve status live (runway, revenue 30 hari) via gateway yang membaca mirror node Hedera, data cross-chain tanpa menulis di L1. Ini juga keahlian juri Prem (Unruggable Gateways) |
| **Alias / `linkToNode`** | Kebijakan default (fee, preferensi) dibagi ke semua bisnis |
| UniversalResolverV2, `ens-cli` MCP | Resolve, dan agen mengelola record-nya sendiri |

### Uniswap
| Primitive | Peran |
|---|---|
| **CCA (Continuous Clearing Auction)** + **LiquidityLauncher/LBPStrategy** (Sepolia) | Lelang token revenue share bisnis yang distress. Harga clearing seragam = valuasi pasar. Setelah lelang, likuiditas otomatis di-seed ke **pool v4** |
| **v4 pool + hook** | Hook `beforeSwap` membaca ENS: trading token bisnis dihentikan otomatis saat nama sedang dalam proses handover atau lapse (pola MandateName dari Batas) |
| **Trading API** + **`X-Agent-Info`** | Bidder atau agen penilai bayar dengan token apa pun, lalu di-swap ke aset ENSIP-31 |
| **Universal Router + Permit2** | Bid dan swap dalam satu transaksi dengan signature permit |
| **v3/v2 pools** | Sumber harga (TWAP) untuk valuasi token pembayaran |
| **Smart Wallet Calibur (EIP-7702)** | Akun operator 7702, consent ENSIP-28 via ERC-1271, batch: bid + permit + swap |
| **Uniswap AI skills** | Tooling dev (dicatat di AI attribution) |
| ❌ UniswapX | Tidak ada di testnet |
| ❌ The Compact | Tidak ada di testnet (bisa jadi alternatif escrow di mainnet, masuk roadmap) |
| ❌ LP API / LP management | Bukan inti ide. Hindari supaya tidak terlihat tempelan |

### Risiko scope (72 jam)
Ini daftar *maksimal*. Urutan prioritas pengerjaan:
1. **Hari 1**: nama ENSv2 + role transfer + x402/HCS ledger.
2. **Hari 2**: CCA + hook v4 + agen penilai.
3. **Hari 3**: CCIP-read gateway, splits/earn-out, HCS-14, video.

Primitive yang belum sempat dikerjakan masuk "Roadmap", jangan dipalsukan.

## 11. Cek kebaruan tahap 2 dan revisi ide (3 Des 2026)

**Temuan: inti "jual-beli agen" ternyata SUDAH ADA.**
- ClawPump (Solana): beli atau bid agen, wallet + skill + config + histori pindah ke pembeli.
- ens8004.xyz: menjual nama ENS = menjual agen ERC-8004-nya.
- SeiAgent: agen sebagai NFT yang bisa di-relist.
- Moss / FAT Protocol, Metaplex Agent Finance, Sentio, Pump.fun tokenized agents: saham atau revenue share agen.
- OKX AI Marketplace, Hunazo, Daski: marketplace dengan reputasi agen.
→ "Alih" versi lama **tidak cukup baru**.

**Celah yang BELUM terpecahkan (terdokumentasi oleh orang lain):**
- Revenue agen tidak bisa dipercaya: TRM memperkirakan hanya 0,6–7,5% commerce x402 yang benar-benar dilakukan agen. Filter Artemis memangkas $24M menjadi $1,6M.
- Filter wash yang ada hanya menangkap self-trade dan dana berputar. **Pembayaran dari wallet LAIN milik owner (related party) tidak terdeteksi** (ditegaskan eksplisit).
- Draft "agent income statement" (kasus agen Bucks #8811, Ethereum Magicians) hanya bisa mengecualikan *alamat owner yang terdaftar*, **bukan wallet owner lain**. Dari 30,33 USDG yang diterima Bucks, hanya 3 USDG yang benar-benar dari pelanggan eksternal.
- Syarat prize Hedera "revenue must come from counterparties other than the builder" adalah masalah yang sama persis.

**Ide revisi: Alih v2, pendapatan agen yang bisa diaudit + pasar akuisisi berbasis pendapatan teraudit**
1. **Pengungkapan pihak berelasi via ENSIP-28.** Bisnis agen *wajib* mendaftarkan semua akun yang dioperasikannya (consent EIP-712) di `accounts[...]` pada namanya. Pembayaran dari akun-akun itu otomatis tidak dihitung sebagai revenue.
2. **Bond pengungkapan (slashable).** Penjual mengunci bond di escrow. Kalau ada wallet berelasi yang tidak diungkapkan dan terbukti, bond di-slash ke penantang.
3. **Agen auditor (pemburu bounty).** Mereka menelusuri asal dana pembayar lewat mirror node Hedera: siapa yang membuat akun (payer fee pembuatan akun), siapa yang mendanainya, dan siapa yang memberi allowance. Mereka mengajukan bukti on-chain, lalu dibayar dari bond yang di-slash. **Revenue auditor datang dari pihak lain**, cocok untuk Most Profitable.
4. **Laporan laba-rugi teraudit** = pembayaran x402 dikurangi pihak berelasi, dikurangi yang terbukti wash. Laporannya dipublikasikan ke HCS dan dirangkum di record ENS (CCIP-read).
5. **Pasar akuisisi dan pendanaan** memakai *revenue teraudit*: lelang CCA untuk token revenue share, akuisisi atomik via role ENSv2, re-attest ENSIP-25/28, dan earn-out via x402 splits yang dihitung dari revenue teraudit.
6. Klaim kebaruan: **mekanisme related-party disclosure + challenge untuk revenue agen** (belum ditemukan di ekosistem maupun hackathon), memakai ENSIP-28 sebagai daftar pengungkapan, dan dipakai untuk menentukan harga akuisisi. Jual-beli agen sendiri BUKAN klaim kebaruan.

Sumber: TRM (trmlabs.com/trm-tech-blog/whos-actually-paying-measuring-ai-agent-payments-onchain), a16z crypto "honest number", gncrypto (filter Artemis), edgex (Bucks ledger), clawpump.tech/marketplace, ens8004.xyz, moss-5.gitbook.io/moss, metaplex.com/docs/agents/agent-finance.

### Tetangga terdekat: **Assay** (ETHOnline 2026, juara 3 Bazantic, juga submit ke Hedera)
- Fungsinya: pre-flight berbayar x402 yang mengecek apakah **reputasi/review** ERC-8004 suatu agen asli. Ia memakai 11 detektor heuristik (konsentrasi reviewer/HHI, sybil farm, proof-of-payment) dan membaca subgraph The Graph. Receipt-nya disimpan di HCS.
- **Bedanya dengan Alih v2:**
  - Assay = *review/reputasi*, *heuristik statistik*, *read-only verdict*.
  - Alih = *pendapatan* (bukan review), *pengungkapan wajib + bond yang bisa di-slash + bukti asal dana on-chain yang bisa di-challenge*, dan hasilnya *dipakai sebagai harga akuisisi/lelang*.
  - Alih memakai ENSIP-28 sebagai daftar pengungkapan. Assay tidak memakai ENS.
- **Implikasi**: juri Hedera dan ETHGlobal mungkin pernah melihat Assay. Di README, Assay **wajib** disebut di matriks kompetitor (pola Batas), dengan pernyataan jelas: "heuristik bisa diakali sybil yang sabar. Pengungkapan + bond mengubah insentifnya: berbohong itu mahal."
- Data pendukung: arXiv 2606.26028 (98,7–100% feedback ERC-8004 tanpa proof of payment), dikutip Assay.

## 12. Sponsor baru: ParticleCS / Bloxchain Protocol ($1.750: 1k/500/250), ditambahkan 3 Des
- Prize: "Best Governed Agentic App with Bloxchain Protocol". Banyak aktor (agen/otomasi/manusia) berbagi otoritas di bawah guardrail on-chain.
- Syarat:
  - `@bloxchain/contracts` + `@bloxchain/sdk` terbaru dengan address resmi;
  - deploy minimal 1 governed Account;
  - repo publik (setup, arsitektur, link tx);
  - video 2–4 menit yang menunjukkan **aksi yang diizinkan DAN yang ditolak** on-chain;
  - isi form feedback Bloxchain (https://forms.gle/DKkTisEkeEeh7nay7) dan sebutkan di write-up.
- Teknis:
  - Account = SecureOwnable (owner/broadcaster/recovery + **time lock 1–90 hari**) + RuntimeRBAC (role per function selector) + GuardController (whitelist target per fungsi).
  - Account baru menolak semuanya ("vault") sampai guard batch dan role batch di-set.
  - Alur: request → on hold → **review → approve/cancel**. Meta-tx: owner menandatangani dengan ECDSA, broadcaster yang mengirim.
- Jaringan: **Sepolia ✅** (chain yang sama dengan ENS + Uniswap CCA), Base Sepolia ✅. Hedera ❌, Unichain Sepolia ❌.
- Address (katalog createx-v1.1.0, sama di semua jaringan): BasicFactory `0xd0b7fb73518a6f02a06213c909ecb9f410c48da8`, BasicAccount `0xcd82b509a099b69e612ebc8c20bbe9f900b17402`, EngineBlox `0x3500b5a7b73d691b32cec7bb7346dc16e78808a3`. Katalog lama `createx-v1` di-archive 1 Des 2026, **jangan dipakai**.
- Kematangan: repo 10 stars, audit Nethermind hanya untuk core (BasicAccount di luar scope). Sponsor kecil dan baru, jadi **kompetisinya kemungkinan sangat sedikit**.

### Kecocokan dengan Alih v2 (sangat tinggi)
- **Treasury bisnis agen = governed Account**. Aktornya: agen operator (role terbatas: hanya bisa bayar inference dan menerima pembayaran), pemilik (owner), dan **escrow akuisisi/auditor** (recovery/reviewer).
- **Time lock = jendela challenge auditor.** Pengalihan bisnis (ganti owner, tarik bond) masuk *on hold*. Selama masa tunggu, auditor bisa mengajukan bukti pihak berelasi, dan reviewer bisa **cancel** settlement.
- **Bond pengungkapan** disimpan di Account. Penarikannya hanya lewat time lock, jadi penjual tidak bisa kabur sebelum masa audit selesai.
- Demo "allowed vs rejected": operator membayar inference = diizinkan. Operator mencoba menarik bond atau memindahkan treasury = ditolak GuardController. Ini persis syarat prize.

### Keputusan 3 partner (maksimal 3)
| Opsi | Kelebihan | Kekurangan |
|---|---|---|
| Hedera + ENS + **Uniswap** | Hadiah 1st $1.5k | CCA/hook terasa "ditempel"; kompetisi Uniswap ramai (LPToken.fun, Tare, Otter, dll.) |
| Hedera + ENS + **ParticleCS** ✅ | Mekanisme inti (time lock = challenge window) **benar-benar butuh** Bloxchain; kompetisi sedikit; sama-sama di Sepolia dengan ENS | Hadiah 1st $1k |
**Rekomendasi: Hedera + ENS + ParticleCS.** Uniswap tetap boleh dipakai (swap ke aset ENSIP-31), tapi tidak di-submit sebagai prize, sehingga scope bisa dipangkas (CCA/hook masuk roadmap).
