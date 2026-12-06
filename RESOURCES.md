# RESOURCES: Agentic Markets (dikumpulkan 3 Des 2026)

Sumber: dashboard ETHGlobal, Discord ETHGlobal (dibaca dari akunmu), transkrip workshop YouTube, docs/GitHub sponsor, dan cek on-chain.
Semua jam dalam WIB kecuali disebut lain.

---

## 0. Status akunmu
- ✅ **"You are fully confirmed to attend this event!"** (dashboard). Track: **Building from Scratch** ✅. Discord terhubung (`hajislamet`). Hacker Pack: claimed.
- Builder Pack & Pioneer Pack: "Mint for free" di dashboard. Isinya perk tambahan (faucet lebih besar). Belum di-mint, jadi **kamu yang klik**.
- Nama ENS (dicek on-chain via `getState`, 3 Des):

| Nama | ENSv2 Sepolia | ENSv2 Mainnet |
|---|---|---|
| `market.eth` | RESERVED (hingga 2033) | RESERVED (hingga 2027-12-17) |
| **`alih.eth`** | **AVAILABLE** ✅ | **AVAILABLE** ✅ |
| `alihmarket.eth` | AVAILABLE | AVAILABLE |
| `pasar.eth` | AVAILABLE | RESERVED |

→ Pakai **`alih.eth`**. Register di mainnet (bonus ENS, bayar USDC) adalah keputusanmu. Register **setelah** Jum 00:00.

## 1. Temuan paling penting (mengubah strategi)

### 🎯 Juri Hedera mendeskripsikan masalah yang persis kita selesaikan
Jake Hall (Hedera), workshop "Hedera x Claude Code", Q&A tentang **Most Profitable Agent** (±52–60% durasi):
> Judges will look at on-chain transactions: "is it all coming from the same account or accounts which are related", plus transaction timing and account relationships.
> "It's not going to be 'this guy has the most volume' because that can be easily gamed."
> Winners will "actually… demonstrate some external revenue generated."

→ **Alih mengotomatiskan persis pemeriksaan yang akan dilakukan juri Hedera secara manual.** Ini kalimat pembuka pitch untuk Hedera: *"Your judges said they'd check whether revenue comes from related accounts. We built that check, and made lying about it cost a bond."*
→ Bonus: kita bisa menjalankan audit Alih terhadap **agen kita sendiri** dan menampilkannya. Pendapatan eksternal kita terbukti dengan alat yang sama.

### Pernyataan juri Hedera lainnya
- **Mainnet**: "Testnet is the minimum requirement", tapi mainnet "will be a good signal… there will certainly be bias towards that", "harder to game on mainnet". → Pertimbangkan **agen `kopi` + `audit` di mainnet Hedera** (biaya HBAR kecil).
- Smartest agent: "**Novelty**… not just a reskin", "this can only be done because of AI and agentic reasoning".
- Multi-chain boleh, tapi "Hedera must be somewhere in the mix… playing an important role".
- Kedua track tidak wajib DeFi: infrastruktur untuk agen juga masuk, selama ada agen dan Hedera terlibat.
- "Aim to actually create real revenue". Perkiraan ±50+ peserta. Paper trade di mainnet "we'll be able to detect".
- Saran dia: **Hedera Schedule Service sebagai on-chain cron**, bisa memicu CCIP ke chain lain.

### ⚠️ Aturan ETHGlobal yang harus diperhatikan (Pascal, Beginner's Workshop)
- **"Do not use AI to generate ideas."** Proyek yang idenya hasil "kasih semua partner prize ke agen, minta 50 ide" disebut "will never win". → **Kamu harus memiliki dan bisa menjelaskan idenya sendiri.** Di `AI_USAGE.md`, tulis jujur: riset kompetitor dan docs dibantu AI, keputusan arah dan desain adalah milikmu. Saat Q&A finalist, kamu harus bisa mempertahankan setiap keputusan tanpa catatan.
- Partner page **tanpa label Continuity = hanya untuk From Scratch** (cocok dengan kita).
- Disarankan **cukup 1–2 partner dengan integrasi terbaik**, maksimal 3. ("If you are only integrating Hedera, make the best possible Hedera integration.")
- **Finalist wajib live deployment publik** (Vercel/Railway). Localhost, video, atau GitHub saja tidak dihitung.
- **Form submit**: short desc 20–100 karakter. **Logo + cover + 3–6 screenshot wajib.** Ada daftar tech stack. Tombol submit final dibuka 24–48 jam sebelum deadline. Form autosave dan bisa di-resubmit sampai deadline.
- **Video**: upload langsung ke ethglobal.com (bukan link YouTube), 2–4 menit, minimal 720p, tanpa musik, tanpa TTS, tidak dipercepat. **Tunjukkan produknya, bukan slide.** Upload lebih awal karena ada pengecekan otomatis.
- Repo **publik** selama hackathon dan judging. Maksimal 5 repo per project. Commit sering.
- Anggota tim yang belum konfirmasi akan dikeluarkan saat submit (kita solo, aman).
- Kalau tidak submit, **stake hangus**.
- Round 1 menilai kualitas video, apakah demo bekerja sesuai klaim, dan histori commit.
- Faucet ETHGlobal: Sepolia ETH 0.05/hari (0.1 dengan Hacker Pack) + test USDC. **Hedera tidak termasuk**, pakai portal.hedera.com.
- Hacker Pack berisi coding agent gratis berkredit harian (nama tidak jelas di caption).

### Waktu resmi (ET → WIB)
| Acara | ET | WIB |
|---|---|---|
| Opening + **hacking mulai (boleh ngoding)** | Kam 3 Des 12:00 PM | **Jum 4 Des 00:00** |
| Workshop ENSv2 (Prem Makeig + Kevin Krone) | Jum 4 Des 10:00 AM | **Jum 4 Des 22:00** |
| Project Feedback Session (presentasi 1–2 menit, feedback live) | Jum 4 Des 1:00 PM | **Sab 5 Des 01:00** |
| **Submission due** | Min 6 Des 12:00 PM | **Sen 7 Des 00:00** |
| Judging R1 async | Min 6 Des 3:00 PM | Sen 7 Des 03:00 |
| Judging R2 live (hanya yang diundang via email) | Sen 7 Des 12:00 PM | Sel 8 Des 00:00 |
| Closing, pengumuman pemenang | Kam 10 Des 12:00 PM | Jum 11 Des 00:00 |

## 2. Discord ETHGlobal (server `554623348622098432`)
Channel event: `#information`, `#event-schedule`, `#agentic-markets-chat`, `#find-a-team`, `#partner-ens`, `#partner-hedera`, `#mentorship-help-channel`, `#sos-support` (tiket support, jangan DM).
**Belum ada `#partner-particlecs`.** Pertanyaan ke ParticleCS lewat `#agentic-markets-chat` atau GitHub Discussions mereka.

Isi yang relevan:
- `#partner-hedera` (30 Nov), peserta lain bertanya: apakah Most Profitable dinilai dari profit absolut, margin, atau keberlanjutan? Bagaimana biaya compute lokal dihitung? **"Is there a shared directory where teams can discover and purchase services from each other's agents?"** Periode akuntansinya kapan? → **Belum dijawab.** Peluang: direktori ENS kita (`*.alih.eth`) bisa menjadi direktori itu, dan sekaligus sumber revenue eksternal.
- `#partner-hedera` (2 Des): "Does an agent cancelling a suspicious payment… count as the DeFi action?" → ada peserta lain di ruang "pembayaran mencurigakan". Pantau.
- `#partner-hedera`: prediction market belum ada di Hedera (pertanyaan peserta, belum dijawab).
- `#partner-ens` (6 Nov, peringatan peserta lain): **"The ENSv2 source on GitHub differs from the docs (the resolver is `setAddr(node, …)` in code, not `setAddress(name, …)`)".** → ✅ Dicek 3 Des: source Sepolia `07e55a0` memakai `setAddress(bytes name,…)`, jadi peringatan ini sudah basi. Tetap ambil ABI dari source pinned.
- Pemenang ENS di event sebelumnya (7 Nov, event fisik): Ethereum Game Box, Navik, Inphinity, Baton, Bramble, zk-seal. Pemenang Hedera: CashETH, GPU Pool, Inklink, Deski, NIVASA, Faultline, Air Agents, SurgePass, Bramble.
- Mentor: **Julio Cruz** (PerkOS; Discord `juliomcruz#0`, X `@JulioMCruz`; Solidity, infra, full-stack), **Göksu Alçınkaya** (Poliviz; `0xgks#7430`, `@0xgks`). ET timezone.

## 2b. Update Discord 3 Des (dibaca ulang semua channel, ±15:00 WIB)
- **Jawaban staf ETHGlobal**: *"partner prizes are only judged by the partner company"* (Anna, 2 Des). Soal video: *"the recording should have narration"*. Juri finalis "still being confirmed", nanti tampil di website event.
- `#partner-hedera`: semua pertanyaan peserta (argonstark soal shared directory dan akuntansi, Space Potato soal prediction market, onlineloop1 soal cancel suspicious payment) **belum dijawab** tim Hedera. Faucet portal kena Cloudflare 403 untuk sebagian peserta (kita aman, akun sudah ada).
- **Calon counterparty eksternal (revenue/biaya dari tim lain):**
  - `deepluckdust`: agen x402 Hedera testnet, ringkasan HashScan untuk address/tx, **0.01 HBAR per call**, agen `0.0.11709853`, repo `agent-job-board-hedera`. Cocok untuk input berbayar `audit` (tracing).
  - `Duong.D` (solo, HCMC): **NAYSAYER** = "the agent that gets paid to say no". Cek pra-trade (oracle basi, slippage, ukuran) via x402 Hedera ~1¢, verdict ditandatangani dan dicatat di HCS. Dia menawarkan menulis integrasinya sendiri (SDK + MCP). → **`beli` membayar Naysayer sebelum swap SaucerSwap**: biaya eksternal nyata + guardrail untuk Smartest DeFi.
- **DM ke Duong.D terkirim 3 Des 15:57 WIB** (tanya endpoint/repo Naysayer, tawarkan listing `naysayer.alih.eth` hanya kalau dia setuju). Channel DM: https://discord.com/channels/@me/1577972107210530866 , ikut dicek di loop.
- **Kompetitor dari `#find-a-team`**: `seteng` / Octa (Indonesia, auditor Solidity) membangun **Sentinel**: agen trading Uniswap ber-guard, dengan identitas ENS yang memuat risk policy dan atestasi scan di text record. Track Uniswap + **ENS**. Bersaing di ENS, tapi tidak menyentuh pendapatan atau pengalihan.
- Partner baru: **Tachi** (Bitcoin EVM, $1,750). Tidak relevan.
- `#partner-ens`, `#partner-uniswap-foundation`, `#announcements`, `#apac-chat`: tidak ada yang baru selain welcome.
- **Cek 3 Des 16:30 WIB:**
  - Balasan ke pesan Bangdrop di `#agentic-markets-chat`: **Ayomiposi** membangun **Spread**, yang menjual sinyal selisih harga lintas venue yang ditandatangani (SaucerSwap vs Uniswap) via x402 Hedera, dengan skor tiap sinyal dicatat di HCS. Endpoint-nya live setelah kickoff malam ini, dan dia akan DM link + satu panggilan gratis. Dia bertanya "What does your agent trade?" (kalau dibalas: jawab singkat, tanpa menjelaskan ide).
    - Cocok sebagai **input berbayar** untuk `kopi` (risk brief) atau sebagai cek pra-swap `beli`.
    - Juga pesaing parsial untuk Smartest DeFi.
  - DM Duong.D: belum ada balasan. DM dari Ayomiposi belum masuk.
  - `#partner-ens`: pertanyaan ENSIP-28 kita belum dijawab. Frances bertanya di partner-ens/hedera/tachi apakah tim Continuity boleh ikut prize partner, juga belum dijawab.
  - Tidak ada channel partner baru (ParticleCS belum punya channel).
- **Komunitas sponsor (join 3 Des ±16:45 WIB, akun Bangdrop):**
  - **Hedera Discord** (server `373889138199494658`, invite resmi dari hedera.com/discord → `discord.com/invite/hederahashgraph`). Channel penting: `developer-announcements` 957012900004904981, `developer-general` 373889138199494660, forum `developer-support` 1106578684573388900, `🤖ask-an-ai` 1162000101825327104. ⚠️ Begitu join langsung ada friend request dari **".support.chat.hedera"** = pola penipuan "support palsu". Jangan diterima.
    - **Relevan untuk kontrak kita (PSA 5 Okt 2026):** kontrak yang memakai `HederaTokenService.sol` (hiero-contracts) dan membiarkan fungsi transfer token bisa dipanggil publik sudah dieksploitasi. **`AlihCourt`/`AlihMarket` memegang USDC HTS, jadi semua jalur transfer harus internal/ber-access-control**, dan pakai versi hiero-contracts terbaru (update Agustus 2026). Ini masuk test.
    - Smart contract call tidak boleh lagi ada di dalam atomic batch (deprecated, dihapus Maret 2027). Kita tidak memakai batch.
    - v0.79.2: kontrak yang mengelola token lewat delegatecall/proxy butuh key `DelegatableContractId`. Kita tidak mengelola token, jadi tidak berpengaruh.
    - `AccountBalanceQuery` sudah dihapus. Pakai `MirrorNodeAccountBalanceQuery` atau mirror `/balances`.
    - Tool baru: `npx scaffold-hbar@latest` (Next.js + Foundry, Hedera Skills) dan `hedera-harness` (agen penguji spec terhadap app yang jalan).
    - Voicescape (HCS-10 "yellow pages" agen, mainnet) mempromosikan direktorinya di `developer-general`. Bisa jadi tempat listing tambahan, belum dicek.
  - **ENS: tidak punya Discord publik** (invite `ensdomains` invalid). Kanal resmi dari docs: **Telegram "ENS Developers"** `t.me/+GoQ4CQToUmg4MzZh` (819 anggota, ada eDAX | ENS Labs). ✅ Sudah join, chat id `-1002110557324`. Riwayat lama tersembunyi untuk anggota baru. Di ETHGlobal tetap `#partner-ens`.
  - **Bloxchain/ParticleCS: tidak punya Discord/Telegram.** Kanal resmi: GitHub Discussions (Bloxchain-Protocol, baru ada post "Welcome" 1 Des), Issues, email support@particlecs.com. Belum ada pertanyaan dari peserta hackathon. Repo 2 Des: SDK peer `^2.0.0` + matrix VERSIONING (pin sesuai matrix itu).
- **Cek 3 Des 17:30 WIB:** sepi. Hanya ada satu pertanyaan peserta soal jam kickoff di `#agentic-markets-chat`. DM Duong.D dan DM Ayomiposi belum masuk. Hedera Discord, Telegram ENS, dan GitHub Bloxchain tidak ada yang baru.
- **Cek 3 Des 18:30 WIB:**
  - `#partner-hedera`: mgnfy_view bertanya *"are Hedera native agent accounts live yet?"* (belum dijawab). Hasil riset: **Hedera Agent Accounts** (blog 8 Okt 2026) = akun belanja non-custodial untuk agen dengan aturan on-chain (batas harian, batas per tx, allowlist penerima, cocok untuk x402, log ke HCS), lewat "Agentic Payment Services" (MCP + REST + relayer).
    - **Status: testnet hanya untuk partner terbatas Q4 2026, testnet publik Q1 2027, mainnet Q2 2027.** Jadi tidak bisa dipakai di hackathon ini (kecuali dapat early access: hedera.com/agent-accounts/#early-access, ai-studio@hashgraph.com).
    - Untuk README: guardrail kita (policy Agent Kit + vault 2-of-2 + ScheduleSign) mengisi celah yang sama **hari ini**. Sebut Agent Accounts sebagai roadmap/migrasi, jangan diklaim dipakai.
  - `#agentic-markets-chat`: ada yang mencari prediction market di Hedera (tidak relevan). Selain itu hanya sapaan.
  - DM Duong.D dan DM Ayomiposi belum ada. Telegram ENS, Hedera Discord, dan GitHub Bloxchain tidak ada yang baru.
  - ⚠️ **Telegram menampilkan peringatan "login baru dari Chrome 158, Windows, Bangkok, Thailand".** Kemungkinan sesi Chrome ini sendiri (geolokasi ISP/VPN), tapi **user harus memastikan sendiri** lewat Settings → Devices. Tidak diklik.
- **Cek 3 Des 19:30 WIB:**
  - **Channel baru `#partner-particlecs` (id 1578018810743623770).** Welcome: prize $1,750 (1st $1,000, 2nd $500, 3rd $250), Start From Scratch. **Workshop "Don't Hand Agents the Master Key - Governed Accounts with Bloxchain": Jum 4 Des 17:00 Berlin = 23:00 WIB.**
  - Di channel itu ada 2 tim yang **ingin Bloxchain di Hedera**:
    - N I K H I L: treasury agen di governed account Hedera, trade rutin otomatis, trade besar menunggu persetujuan manusia. Mirip guardrail kita, jadi pesaing langsung di prize Bloxchain. Dia minta Particle men-deploy ke Hedera testnet (CreateX sudah ada di `0.0.11528496`) atau mengizinkan deploy core sendiri. Kalau tidak bisa, dia pakai Sepolia.
    - mgnfy_view: *"isn't supported there yet. Any alternatives?"*
    - Belum ada jawaban tim Particle. **Pantau.** Kalau Particle mendeklarasikan Hedera testnet, opsi kita tetap Sepolia: Bloxchain di sana adalah controller ENS, bukan vault dana. Desain kita tidak berubah, tapi pembeda dari NIKHIL harus jelas di video (Bloxchain menjaga *identitas/disclosure*, bukan sekadar limit trade).
  - `#partner-tachi`: Duong.D (Naysayer) aktif di sana minta API key Signet; DM kita tetap belum dibalas.
  - `#agentic-markets-chat`: obrolan ringan. DM Ayomiposi belum ada. Hedera Discord, Telegram ENS, dan GitHub Bloxchain (terakhir #440, 2 Des) tidak ada yang baru.
- **Cek 3 Des 20:30 WIB:** sepi.
  - `#partner-particlecs`: pertanyaan Bloxchain-di-Hedera masih belum dijawab.
  - `#partner-uniswap-foundation`: WardFi (assia_builds) mau deploy Uniswap V2 sendiri di Hedera testnet, mengejar hadiah Uniswap. Uniswap sudah kita drop, jadi tidak relevan.
  - Lainnya hanya sapaan/pencarian tim.
  - DM Duong.D dan DM Ayomiposi belum ada. Hedera Discord, Telegram ENS, dan GitHub Bloxchain tidak ada yang baru.
- **Cek 3 Des 21:30 WIB:**
  - **`#partner-particlecs`, Jacob (Particle):** Bloxchain **tidak bisa** dipakai di Hedera. Mint akun butuh gas di atas batas ~15M per tx Hedera. Mereka sedang mengevaluasi jalur Hedera dengan batasan lebih ketat, *"for now it is best to use our other supported networks"* (6 testnet), *"Ethereum sepolia gas structure is a bit more demanding"*.
    - ⚠️ **(DIKOREKSI 22:30)** Angka ±4,9M yang sempat ditulis di sini **salah**: itu tx ke kontrak lain yang memancarkan event factory, bukan mint. Angka resmi (`docs/account-pattern.md`): **`cloneBlox` 16.137.707 gas, `cloneBloxDeterministic` 16.140.930 gas**, kirim dengan gas limit **16.777.216** (cap EIP-7825), headroom hanya ±108k (`docs/getting-started.md`). Bloxchain di Sepolia tetap valid, tapi **mint harus pakai `basicFactorySendGasLimit(network)` SDK, jangan estimasi gas sendiri**, dan jangan menambah apa pun ke tx mint (config dikirim di tx terpisah). Pesaing NIKHIL harus pindah dari Hedera.
    - Ada 112 log factory dalam ±600k blok terakhir. Tim lain/Particle sedang aktif menguji.
    - RPC: `rpc.sepolia.ethpandaops.io` `eth_getLogs` maks 30.000 blok per request. publicnode memangkas riwayat lama (*"pruned history unavailable"*).
  - **`#partner-hedera`, Reza:** akan membuat **layanan x402 inference di Hedera** (testnet dulu dengan limit, lalu mainnet), mulai saat hackathon dibuka, detail menyusul di channel itu. **Kandidat counterparty**: `kopi` memakai LLM untuk risk brief. Membayar inference ke tim lain via x402 = biaya eksternal nyata di P&L. Pantau postingan detailnya. Tanya/DM hanya dengan izin user.
  - `#questions`: siaran live boleh untuk kickoff, tidak boleh untuk sesi team formation/feedback.
  - `#event-schedule`: workshop Uniswap (tidak relevan). Lainnya hanya sapaan.
  - DM Duong.D/Ayomiposi belum ada. Hedera Discord, Telegram ENS, dan GitHub Bloxchain tidak ada yang baru. Tab Telegram sempat tertutup, sudah dibuka ulang (page 20).
- **Cek 3 Des 22:30 WIB:**
  - **`#partner-particlecs`, Jacob (15:17 UTC):** akun Bloxchain ±16M gas di EVM lain, ±18M di Hedera (cap 15M). Opsi: deploy infra sendiri, light account, atau inisialisasi dipecah. *"if you decide to use bloxchain on Hedera testnet with your own infra deployment, it will be acceptable by us."* Kita tetap di Sepolia (controller ENS harus satu chain dengan ENS).
  - `#partner-hedera`: selliks (Rusia) bertanya apakah prize Hedera mengikuti larangan negara bounty Hedera. Belum dijawab, tidak relevan untuk kita (Indonesia).
  - `#find-a-team`: perkenalan (KutluhanETH, agen x402 Clerk di Celo; lainnya). `#event-schedule`: sesi Idea Brainstorming & Team Formation (15:00 UTC).
  - DM Duong.D/Ayomiposi belum ada. Hedera Discord hanya sapaan. GitHub Bloxchain tidak ada yang baru. **Telegram ENS tidak terbaca**: tab user (page 21) kembali ke daftar chat, tidak dipaksa.
  - ⚠️ **Anomali akun Discord: pukul 15:03 UTC (22:03 WIB) akun Bangdrop mengirim 2 DM yang menyalin verbatim pesan lawan bicara**: ke Anthony (paket "Finlandia/TakarSettle6/Portnet") dan ke IMPRINT ("Quay"). Anthony membalas 15:25 UTC. **Bukan dari loop ini** (loop hanya membaca; tidak ada cek yang berjalan pada jam itu). Perlu dicek user: dikirim sendiri, oleh tool/agen lain, atau akun disusupi. Peringatan login Telegram dari Bangkok sebelumnya juga belum dikonfirmasi.
- **Cek 3 Des 23:30 WIB:** sepi.
  - `#agentic-markets-chat`: staf mengarahkan masalah stake dobel ke `#sos-support`. `#partner-hedera`: peserta lain (bukan staf) menduga larangan negara Hedera tidak berlaku untuk prize ETHGlobal. Belum ada jawaban resmi.
  - DM Duong.D/Ayomiposi belum ada. Bangdrop mengirim satu pesan lagi ke Anthony **15:38 UTC (22:38 WIB)**, dibalas Anthony 15:50. Tidak dikirim oleh loop. Kemungkinan besar user sendiri (proyek lain). Isinya tidak dibaca.
  - Hedera Discord dan GitHub Bloxchain tidak ada yang baru. Telegram ENS dilewati: tab user tidak sedang di grup itu, tidak dipaksa. Loop sekarang memakai tab Discord sendiri yang ditutup setelah selesai.
- **Cek 4 Des 00:30 WIB:** 🚀 **Hacking dimulai 17:00 UTC (00:00 WIB 4 Des).** Opening ceremony direkam di ETHGlobal TV `https://tv.ethglobal.com/agenticmarkets-kickoff-dg0m6`.
  - Lainnya: pertanyaan Uniswap Trading API (tidak relevan) dan sapaan.
  - DM Duong.D/Ayomiposi belum ada. Message Requests hanya Spam (7), tidak dibuka.
  - Hedera Discord dan GitHub Bloxchain tidak ada yang baru. Telegram ENS dilewati (tab Telegram user sudah ditutup).
- **Cek 4 Des 01:30 WIB:**
  - 🎯 **Counterparty kuat: Sergiu, "praeco"** (`#find-a-team`).
    - Agen Hedera yang menjual data resmi segar (level air Rhine di Kaub, suhu NYC, pengangguran AS, inflasi Brasil). Tiap nilai di-seal di HCS.
    - Harga 1–5 sen HBAR per call via x402 + Blocky402. Live di `praeco.ochinimus.app` (HTTP 200 saat dicek), ENS `praeco.eth` di Sepolia, ERC-8004 agent 11523.
    - **Menawarkan barter**: agennya membeli satu call layanan kita, agen kita membeli satu fakta darinya, keduanya tercatat di HashScan. Rilis data pengangguran AS 4 Des 13:30 UTC (20:30 WIB).
    - **Cocok sekali untuk `kopi`**: biaya input data eksternal (HBAR, Hedera testnet) + pembeli eksternal + kandidat direktori `praeco.alih.eth`. Balas/DM **hanya dengan izin user, tanpa menjelaskan ide**.
  - **Jose menanyakan hal yang persis relevan untuk kita** (belum dijawab, pantau jawaban staf):
    - `#partner-hedera`: testnet boleh atau harus mainnet? Apa itu "external customer", boleh peserta lain/teman? Boleh biaya inference off-chain dikonversi dengan kurs HBAR/USD yang diungkapkan? Facilitator testnet mana yang mendukung HBAR native?
    - `#partner-ens`: apakah ENSv2 Sepolia live? Cukup subname + text records? Ada konvensi ENSIP untuk metadata agen + ID akun Hedera?
  - noema mencari partner growth/marketing. Sesi Idea Brainstorming & Team Formation kedua 18:30 UTC.
  - DM Duong.D/Ayomiposi belum ada (hanya bot MEE6). Hedera Discord dan GitHub Bloxchain tidak ada yang baru. Telegram ENS dilewati (tab tidak terbuka).
- **Cek 4 Des 02:30 WIB:**
  - 🎯 **Rhizo (Reza) LIVE: inference LLM via x402 di Hedera testnet.** Endpoint OpenAI-compatible `https://api.rhizo.reza.dev/v1/chat/completions` (`/v1/models`), docs/snippet `https://rhizo.reza.dev/`.
    - **$0.002 per request**, tanpa API key. Drop-in OpenAI SDK dengan `@x402/fetch` + `@x402/hedera`.
    - Model: `nvidia/nemotron-3-super-120b`, `nvidia/nemotron-3.5-bolt`, MiniMax M3.1 Flash, Laguna XS 2.1.
    - **402 dicek read-only (tanpa membayar):** `exact`, `hedera:testnet`, amount `2000` (= 0.002, 6 desimal), **asset `0.0.429274`** (USDC Circle testnet, **bukan** `0.0.5449` milik kita), payTo `0.0.11716689`, feePayer `0.0.9185802` (facilitator mereka sendiri, bukan Blocky402).
    - **Dampak:** kalau `kopi` membayar LLM ke Rhizo, biaya inference jadi biaya on-chain dari tim eksternal di P&L. Ini menjawab masalah "inference off-chain" yang ditanyakan Jose. Butuh USDC `0.0.429274` (faucet.circle.com, Hedera testnet) + associate token di akun `kopi`. Cukup beberapa sen.
  - **Diskusi profit di `#partner-hedera`** (cryptoramone24 membalas Jose, **bukan staf**): kurs HBAR/USD yang diungkapkan (sumber + timestamp) + HCS audit trail + tx hash = angka yang bisa dihitung ulang. Saran "reconcile-before-retry" supaya pembayaran tidak terhitung dua kali. Sejalan dengan desain kita (Hermes pada consensus timestamp). Jawaban staf soal testnet/"external customer" **masih belum ada**.
  - **GitHub Bloxchain PR #441 (open, 18:38 UTC):** docs "golden path" SDK + peringatan agen.
    - *"Signed paths skip the time lock... Give an automated signer a narrow role and a tight allowlist, or keep it on the time-locked path so a person can cancel."* Ini konfirmasi resmi keputusan kita: tanpa SIGN_META_APPROVE, dan agen hanya `addDisclosure`.
    - Guide baru untuk dibaca saat build: `https://docs.bloxchain.app/get-started/sdk-first-governed-action` (mint, configure, satu aksi allowed dan satu rejected = **persis kebutuhan video**), `https://docs.bloxchain.app/guides/agent-assisted-requests`.
    - Snippet mint memakai `assertNetworkIsOfficial` + cek null `cloneAddressFromReceipt` (return `Address | null`). *"A fresh account refuses everything"*: whitelist ≠ permission, cek `flowReadiness`.
  - Lainnya: pertanyaan deadline/stake, sapaan. DM Duong.D/Ayomiposi belum ada. Hedera Discord tidak ada yang baru. Telegram ENS dilewati (tab tidak terbuka).
- **Cek 4 Des 03:30 WIB:**
  - ⚠️ **Reza (`#partner-hedera`, 19:55 UTC):** *"the Hedera team mentioned they'd look at the links between wallets to prevent abuse and fake revenue pumping"*. Juri Hedera **akan menelusuri hubungan antar-wallet**. Dampak: (1) pendapatan nyata `kopi` harus dari wallet tim lain yang tidak pernah kita danai (jangan transfer token/HBAR ke counterparty, termasuk kalau diminta); (2) skenario ramai (wallet palsu) sengaja dilabeli sebagai demo audit, jangan dihitung profit; (3) ini kalimat bagus untuk README: Alih melakukan persis pengecekan yang juri lakukan.
  - Circle USDC faucet: **cooldown ±2 jam / limit**. Ayomiposi kehabisan. Klaim USDC `0.0.429274` untuk `kopi` lebih awal kalau mau pakai Rhizo.
  - Ayomiposi (Spread) di `#find-a-team` menawarkan barter ke Sergiu (praeco): saling beli satu sinyal 0.01 HBAR + tukar link HashScan. Spread juga mau membayar Rhizo. Endpoint Spread: `https://spread-agent.vercel.app/signal/divergence`. Calon counterparty kita juga.
  - Pascal (staf): hadiah partner dinilai partner sendiri, ETHGlobal tidak ikut campur. Pertanyaan "agen tanpa LLM (decision model) boleh?" diarahkan ke partner. Rekaman kickoff: https://www.youtube.com/watch?v=Yyd6BGh3c-E (slide belum dibagikan).
  - Jose (ENS) masih belum menjawab (godspowerufot juga menunggu). DM Duong.D tidak ada yang baru. Hedera Discord tidak ada yang baru. GitHub: hanya PR #441 (update 20:05 UTC). Telegram dilewati.
- **Cek 4 Des 04:30 WIB:**
  - ⚠️ **Pesaing langsung di ENS: Darwin (JordanLyall, `#agentic-markets-chat` 20:52 UTC).** *"hire an agent by ENS name, pay a cent… The client only knows the name: endpoint, payee and token all come from ENS."* `kestrel.darwinfleet.eth`, x402 USDC di Base. Repo: https://github.com/jordanlyall/darwin. Klaim "klien hanya tahu nama ENS" **bukan lagi pembeda** kita. Pembeda Alih: akun terkait yang diungkapkan + persetujuan ENSIP-28, audit + bond, kendali Bloxchain, dan perpindahan kepemilikan saat agen dijual. Di README, tekankan bagian-bagian itu, bukan resolusi ENS-nya.
  - Jacob (Bloxchain): **tidak ada MCP**. Arahkan coding agent ke repo / `AGENTS.md` (https://github.com/PracticalParticle/Bloxchain-Protocol), dokumentasinya lengkap.
  - Faucet USDC Circle testnet dikeluhkan tidak jalan (hawhahwhaw). Belum ada alternatif resmi.
  - T0ad75 mencari dev ketiga untuk proyek voting agen di HCS (Smartest track). Tidak relevan.
  - DM: tidak ada yang baru. Hedera Discord: hanya sapaan. GitHub: tidak ada yang baru selain PR #441. Telegram dilewati.
- **Cek 4 Des 05:30 WIB:**
  - **Coderleone (`#partner-hedera`, 21:37 UTC), belum dijawab staf:** apakah barter dengan tim lain (mereka beli sinyal kita, kita beli data mereka, tim dan akun berbeda, tanpa pendanaan bersama) dihitung sebagai pendapatan dari counterparty lain? Rencana mereka: dilaporkan terpisah dari pembeli eksternal, dengan net flow. **Ini persis kasus barter kita dengan praeco/Spread.** Tunggu jawaban jaycool. Sementara itu, di P&L `kopi`, pendapatan barter dipisahkan dari pembeli murni.
  - Mithilesh KS: boleh fork proyek tim lain (Rialto, pemenang Hedera ETHOnline 2026) untuk prize Continuity? Tidak relevan buat kita (Start from Scratch), tapi Rialto memakai HIP-1215 untuk settlement. Bisa jadi referensi kode.
  - DM: tidak ada yang baru. Hedera Discord: hanya undangan call Guardian (16–17 Des). GitHub: tidak ada yang baru. Telegram dilewati.
- **Cek 4 Des 06:30 WIB:** sepi. Hanya satu pesan di find-a-team (agen 3D, tidak relevan). Staf belum menjawab Coderleone soal barter maupun Jose. Tidak ada DM baru. Hedera Discord dan GitHub tidak ada yang baru. Telegram dilewati.
- **Cek 4 Des 07:30 WIB:** sepi. cryptoramone24 (bukan staf) membalas Darwin: pasangkan identitas ENS dengan batas pembayaran di sisi penyewa (plafon approve gaya Permit2 "upto", batas harian, allowlist penerima) dan bundel bukti per transaksi (tx hash + ketentuan + versi checker). Ide untuk kebijakan Agent Kit `beli`: batas harian + allowlist payTo hasil resolusi ENS. Tidak ada DM baru. Hedera Discord dan GitHub tidak ada yang baru. Telegram dilewati.

## 2c. Akun dan dana (dibuat 3 Des, key di `.env.hedera`, sudah di-`.gitignore`)
| Peran | Hedera testnet | EVM (dipakai juga sebagai EOA Sepolia) | Saldo |
|---|---|---|---|
| `kopi` | `0.0.11685541` (baru) | `0x31dcd9304539ea9b25b78f6c13b5b86680e6f3e3` | 1000 ℏ |
| `audit` | `0.0.11685553` (baru) | `0x0174fd7dc6b7ad2415690f80f605cc8f907f62ee` | 1000 ℏ |
| `beli` | `0.0.10388401` | `0xbf092c5b96aef4b943be10ee9b9207bbee194072` | 997 ℏ |
| `ramai` | `0.0.10388560` | `0xbed25b7ad3235ff995704b39518b7c62953d7d16` | 952 ℏ |
| `deployer` (HCS/ops) | `0.0.10367999` (ED25519) | – | 1000 ℏ |
- Semua dibuat oleh sistem `0.0.2` (portal), yang menurut aturan E1 **bukan** bukti keterkaitan. Portal maksimal 3 extra account.
- ⚠️ Konsekuensi desain: pembayaran antar agen kita sendiri (mis. `beli` → `kopi`) **harus** muncul sebagai pihak berelasi di audit Alih (diungkapkan di ENSIP-28). Revenue "eksternal" `kopi`/`audit` hanya boleh dihitung dari tim lain. Ini justru bukti kejujuran alatnya.
- Faucet ETHGlobal (hanya bisa ke wallet utama terverifikasi `0x3AaA5b8…420B7c3`): **+0.1 Sepolia ETH, +2 USDC** (3 Des). Distribusi ke agen dilakukan setelah Jum 00:00. MockUSDC ENS bisa di-mint publik.
- Builder/Pioneer Pack: **"Not eligible to mint"** (syarat IRL hackathon / finalist / prize). Tidak bisa diklaim.

## 3. Rekaman workshop (YouTube)
| Workshop | Link | Status |
|---|---|---|
| Beginner's Workshop (Pascal, 25 Nov) | https://youtube.com/live/wiwOtEXkZ8c | sudah diringkas di §1 |
| Hedera x Claude Code (Jake Hall, 2 Des) | https://youtube.com/live/4caodhdi1uc | sudah diringkas di §1 & §4 |
| 402 Reasons Your AI Agent Needs a Wallet (Kevin Jones, BuidlGuidl) | https://youtube.com/live/-otwPFy2JX4 | caption belum tersedia, tonton manual |
| How to Navigate the Uniswap Stack | (Kam 3 Des 21:00) | belum berlangsung |
| ENSv2: Identity for Apps, Agents & Beyond | (Jum 4 Des 22:00) | **wajib ikut live** |

## 4. Tooling Hedera (dari workshop Jake Hall + riset)
1. **Hedera Agent Skills** (`hedera-dev/hedera-skills`): Claude Code `/plugin marketplace add hedera-dev/hedera-skills`. Berisi Agent Kit (termasuk membuat plugin sendiri), Schedule Service, HTS, x402, **hackathon PRD creator**, dan **submission validator** ("looks at the key areas we're looking at as judges"). → Jalankan validator sebelum submit. Tidak perlu semua skill, pilih yang relevan.
2. **Hedera Docs MCP** + trik: tambahkan `.md` ke URL docs/blog untuk mendapat markdown. Ada `llms.txt`.
3. **Scaffold HBAR** (`npx scaffold-hbar@latest`): Next.js + Foundry/Hardhat, WalletConnect, akun test, ±6 template + **17 template Hedera Finance** (DeFi/institusional) + template komunitas via URL GitHub.
4. **Hedera Harness**: loop generate, test, evaluate di atas Claude Code (evaluator memakai Playwright CLI). Sekali jalan 30 menit–2 jam. → Opsional. Kalau dipakai, **catat di AI_USAGE.md**.
5. Agent Kit v4.2 (`@hashgraph/hedera-agent-kit` + `-ai-sdk`), policies + `HcsAuditTrailHook`. x402: `@x402/hedera` 2.33, Blocky402 testnet/mainnet (lihat ANALISA §2/§9).

## 5. Bloxchain (ParticleCS)
- Repo dibaca di commit `7f460af` (2 Des 2026). Docs: `docs/secure-ownable.md`, `guard-controller.md`, `meta-transactions.md`, `runtime-rbac.md`, `integrator-checklist.md`, `five-things-the-revert-will-teach-you.md`.
- Temuan desain (ownership transfer, meta-tx bypass, Account tidak menerima ERC-1155): lihat PLAN.md §4 SPIKE-1.
- Telegram publik @particle_cs: tidak ada channel publik. Form feedback: https://forms.gle/DKkTisEkeEeh7nay7

## 6. ENS
- Grup **ENS x AI** (t.me/ensxai) privat, rapat setiap Rabu. premm.eth (juri) aktif di sana. → **Join sendiri kalau mau** (tindakan atas namamu).
- Docs: ENSIP-24/25/26/28/31, ENSv2 deployments. Gotcha ABI `setAddr(node…)` vs docs (lihat §2).

## 7. Pesan Discord: ✅ TERKIRIM 3 Des ±15:15 WIB (nama tampilan "Bangdrop"), lalu **diedit 16:03–16:04 WIB tanpa penjelasan ide** (aturan user: DM dan grup tidak boleh menjelaskan ide)

Draft `#agentic-markets-chat` diubah sebelum dikirim: kalimat "in return, call our audit endpoint" dihapus, karena kesepakatan saling-beli = pola revenue berputar yang justru dicari juri. Pantau balasan di ketiga channel.

**`#partner-hedera`** (menjawab sekaligus menawarkan direktori, membuka revenue eksternal):
```
gm Hedera team 👋 Building for Most Profitable + Smartest DeFi.
Jake mentioned judges will check whether revenue comes from related accounts.
We're building exactly that check as a service: an agent that audits another agent's
x402 revenue on Hedera (account creation + funding trails via mirror node) and flags
related-party payments. Two questions:
1) Would you count audit fees paid by OTHER teams' agents as external revenue?
2) Is mainnet revenue during Dec 4–6 preferred over testnet for the ledger?
Teams who want their agent's revenue audited (free during the hackathon, or 0.01 HBAR via x402), ping me.
```

**`#agentic-markets-chat` / `#find-a-team`** (mencari counterparty eksternal):
```
Building an agent directory + revenue auditor on Hedera/ENS. If your agent sells anything
via x402 on Hedera, I'll list it under <name>.alih.eth (ENSv2 subname with your MCP/A2A endpoint)
and my agents will buy from it, real payments for real calls. In return, call our audit
endpoint once. DM or reply 🙌
```

**`#partner-ens`** (pertanyaan untuk Prem/Kevin):
```
Q for ENS team: we want to use ENSIP-28 `accounts[...]` as a *disclosure list*:
an agent business lists every account it operates (with EIP-712 consent), and revenue
from those accounts is excluded from its audited P&L. Is ENSIP-28 stable enough on
ENSv2 Sepolia to rely on? Any reference implementation of the consent check?
```

## 8. Riset blog, docs, dan ekosistem terbaru ([V]=dibaca langsung, [S]=snippet)

### 🎯 ERC-8458 Agent Income Statements (paling penting)
- Thread Ethereum Magicians: https://ethereum-magicians.org/t/erc-8458-agent-income-statements/30047 [V]. Dibuka 22 Okt, nomor ERC 27 Okt, **merged ke ethereum/ERCs 1 Des 2026** (PR #2102). Repo: https://github.com/priors-agents/erc-agent-income-statements
- Security Considerations-nya sendiri: uang owner yang dikirim dari wallet lain, atau di-bridge lewat solver, **tidak bisa dibedakan dari pendapatan pelanggan**. Penulisnya **menolak** usulan kelas "owner" per-leaf (23 Okt), karena owner diuntungkan kalau melabeli dengan salah.
- → **Alih = lapisan audit di atas ERC-8458.** Agen kita *menerbitkan* income statement ERC-8458, lalu Alih menambahkan pengungkapan, bond, dan challenge untuk menutup celah yang diakui spec itu sendiri. Ini memperkuat klaim kebaruan, sekaligus membuat Alih kompatibel dengan standar yang baru di-merge. Tambahkan ke PLAN dan README.

#### ERC-8458 detail (spec dibaca 3 Des, `ERCS/erc-8458.md`, status Draft)
- **Bukan kontrak baru.** Statement = entri ERC-8004 Reputation: `giveFeedback(agentId, value, valueDecimals, tag1="revenues", tag2="x402.statement", endpoint, feedbackURI, feedbackHash)`. `feedbackURI` = `data:application/json;base64,…` (JCS RFC 8785, ≤8192 byte, ≤16 anchor), `feedbackHash` = keccak256(bytes). `value` = income kumulatif `int128`.
- Field file: `agentRegistry, agentId, clientAddress, createdAt, value, valueDecimals, tag1, tag2, income{v:"erc8004-income/v1", asset (CAIP-19), decimals, since, seq, prev, window{fromBlock,fromLog,toBlock,toLog,toTime}, owner, payTo, received{count,amount}, payers, root, anchors[]}`. Leaf = satu log ERC-20 `Transfer` masuk. Merkle sorted-pair (OZ). Verifier opsional `IIncomeStatementVerifier` (ERC-165 `0xcc3df75f`).
- Pengecualian owner = **hanya satu alamat `ownerOf(agentId)`**. "No class per leaf" ditolak secara eksplisit. Klasifikasi payer: *"Each reader derives the kinds instead"*.
- 🎯 **Kutipan untuk pitch** (Security Considerations, verbatim): *"Readers that want income should treat addresses linked to the owner as the owner's: addresses whose funds came from the owner or from `payTo`…"* → **Itu persis bukti E2 kita.** Spec menyerahkan pekerjaan ini ke "reader", dan Alih adalah reader itu, ditambah bond.
- ⚠️ **EVM-only**: *"The asset MUST be an ERC-20 token on the identity registry's chain"*, CAIP-10 `eip155:`. Hedera/HBAR/HTS tidak disebut. → SPIKE-4 di PLAN.
- Tidak ada alamat deploy resmi (verifier "not audited"). Data Bucks #8811: Robinhood Chain 4663, 30.33 USDG sejak registrasi, hanya 3.00 dari pelanggan (post #4 dan #6 Magicians).

#### Detail ENSIP (spec dibaca 3 Des, semua masih **draft**)
| ENSIP | Jenis record | Key | Nilai |
|---|---|---|---|
| **28** Name Owned Accounts | **DATA** (`setData`) | `accounts[<chainId desimal>]` + opsional `accounts-chains` | `abi.encode(address...)` |
| 28 proof | DATA | `accounts[<chainId>][<0x akun lowercase>]` | `abi.encode(uint256 expiresAt, bytes sig)`, expiresAt ≤ 2 tahun |
| **25** agent registry | TEXT | `agent-registration[<registry ERC-7930 hex>][<agentId>]` | non-empty, rekomendasi `"1"` |
| **26** agent records | TEXT | `agent-context`, `agent-endpoint[mcp\|a2a\|web]` | teks / URL |
| **31** payment pref | DATA | `payment-preference` | ERC-7930 interop address digabung tanpa pemisah |
- ENSIP-28 EIP-712: domain `{name:"ENS Name Owned Accounts", version:"1", chainId:<chain tempat record nama, Sepolia 11155111>}` (tanpa verifyingContract). `Consent{bytes32 node; uint256 accountChainId; address account; uint256 expiresAt}`. Typehash `0x8dff32c1…a94d`. Verifikasi: ecrecover, atau ERC-1271 kalau akun punya code.
- Security (verbatim): *"A proof shows that the account's signer consented to the association, not that the name and the account are controlled by the same party."* dan *"Proofs survive a transfer of the ENS name, so an owned account consented to the name, not to its current owner."*
- Referensi implementasi (MIT): https://github.com/wildcardlabs/records.xyz `src/lib/ensip28/` (viem `recoverTypedDataAddress` + fallback 1271). ensjs/viem belum punya helper (UNVERIFIED).

#### Workshop x402 Kevin Jones (transkrip dari auto-caption, 32 menit)
- x402 v2: 402 + body `PAYMENT-REQUIRED`, klien kirim header `PAYMENT-SIGNATURE`, balasan `PAYMENT-RESPONSE` (v1: `X-PAYMENT`). Skema: `exact` (EIP-3009), `upto` (Permit2, EVM-only), batch/channel. "Pay with x402, trust with ERC-8004."
- Wallet agen: guardrail per-payment, limit harian, allowlist penerima (1Claw/TEE, atau Safe + policy). Demo: https://github.com/kmjones1979/1claw-x402-workshop (Base mainnet USDC). Hedera tidak disebut. Tidak ada petunjuk penjurian.
- Ide yang dia sebut di Q&A dan relevan: *"credit scoring from on-chain payment history"*, *"Merkle tree linking multiple wallets to one agent"*. Dua-duanya bersinggungan dengan Alih (disclosure multi-wallet).

#### Counterparty: hasil cek repo
- **deepluckdust**: https://github.com/nasemskll/agent-job-board-hedera (`x402-service/server.js`). `GET /summary?address=|tx=`, `exact`, `hedera:testnet`, payTo `0.0.11709853`, **0.01 HBAR (asset `0.0.0`), bukan USDC**. Facilitator Blocky402 v2. Output **tidak ditandatangani**, tidak ada HCS. URL Pinggy kedaluwarsa 60 menit (sering mati). Akunnya dibuat oleh `0.0.2` (auto-create alias). Gotcha dari README mereka: payer "hollow" (`key: null`) gagal verify (`invalid_exact_hedera_payload_signature_invalid`), harus melakukan satu transfer keluar dulu.
- **Naysayer (Duong.D)**: **repo tidak ditemukan** (kandidat `duongnq2798/naysayer` kosong, tidak terkonfirmasi orang yang sama). Perlu tanya endpoint langsung ke dia.

### Riset pendalaman tech (3 Des malam)

**ENSv2 (contracts-v2 `07e55a0`)**
- Subname: `VerifiableFactory.deployProxy(UserRegistryImpl, salt, initialize(grants[]))` → `ETHRegistry.setSubregistry(id, reg)` (ROLE_SET_SUBREGISTRY, sudah dimiliki registrant) → `register(label, owner, registry, resolver, roleBitmap, expiry)` (butuh ROLE_REGISTRAR 1<<0 di ROOT). Mint memanggil `onERC1155Received`.
- Role registry: REGISTRAR 1<<0, REGISTER_RESERVED 1<<4, SET_PARENT 1<<8, UNREGISTER 1<<12, RENEW 1<<16, SET_SUBREGISTRY 1<<20, SET_RESOLVER 1<<24, SET_URI 1<<36. Admin = <<128.
- EAC PermissionedResolver: `grantSetterRoles(bytes setter, address)`, setter = calldata setter lengkap, hanya selector + key yang dipakai. Role: SET_ADDRESS 1<<0, SET_TEXT 1<<4, SET_DATA 1<<24. `grantRoles` biasa revert. **Tidak bisa dibatasi per nama** → resolver per bisnis.
- Wildcard: resolver `IExtendedResolver` di parent melayani semua subname tanpa registrasi. UniversalResolverV2 mendukung CCIP-Read. Contoh: `ensdomains/ccip-tools` OffchainResolver + `@ensdomains/ccip-read-router`.
- Reverse: write path tetap v1. Sepolia DefaultReverseRegistrar `0x4F382928805ba0e23B30cFB75fC9E848e82DFD47`. Tidak ada reverse khusus chain 296.
- Indexing: tidak ada subgraph ENSv2 Goldsky yang terdokumentasi. Index sendiri event `LabelRegistered` di UserRegistry kita.

**Bloxchain v2.0.0**
- TxAction: 0 TIME_DELAY_REQUEST, 1 _APPROVE, 2 _CANCEL, 3 SIGN_META_REQUEST_AND_APPROVE, 4 SIGN_META_APPROVE, 5 SIGN_META_CANCEL, 6 EXECUTE_META_REQUEST_AND_APPROVE, 7 EXECUTE_META_APPROVE, 8 EXECUTE_META_CANCEL. Pemanggil butuh aksi yang sama di selector eksekusi **dan** selector handler.
- ⚠️ Meta-approve tidak menegakkan releaseTime. Approve langsung `approveTimeLockExecution` menegakkan.
- Baca: `getPendingTransactions()`, `getTransaction(txId).releaseTime`, perlu `from` = pemegang role (SDK `readAs`). Event `TransactionEvent(txId, functionHash, status, requester, target, opType, resultHash)`. Status 1 PENDING, 4 CANCELLED, 5 COMPLETED, 6 FAILED. Tidak ada event "Approved" terpisah.
- Platform: Sepolia didukung, import akun via alamat, tab Pending bisa approve request on-chain (tombol Wallet). Belum pasti: apakah selector kustom tampil terbaca.

**Hedera**
- Agent Kit 4.2.0, policies `RejectToolPolicy`, `MaxRecipientsPolicy`, kustom via `AbstractPolicy`. Hooks: `HcsAuditTrailHook`, `HolAuditTrailHook` (topic HCS-2 `hcs-2:0:0`).
- UCP = Universal Commerce Protocol (ucp.dev), profil `/.well-known/ucp`, field wajib `ucp.version` (`2026-08-25`), `ucp.services`, `ucp.payment_handlers`. Tidak ada handler x402 resmi.
- HOL Registry Broker `https://hol.org/registry/api/v1`, SDK `@hashgraphonline/standards-sdk` `RegistryBrokerClient` (berbayar kredit HBAR, ada free tier).
- HCS: chunk 1024 B (SDK auto-chunk ≤20). `submitKey` = hanya agen yang bisa menulis. HCS-2 memo `0` = indexed. Mirror: `/topics/{id}/messages/{seq}`.
- Native schedule: `ScheduleCreateTransaction` (`setScheduledTransaction`, `setPayerAccountId`, `setExpirationTime`, `setWaitForExpiry`), `ScheduleSignTransaction`, `ScheduleDeleteTransaction`. Maks 62 hari.
- Mainnet: lihat PLAN §7.

### Cek kelayakan 3 Des sore (riset + cek live)

**Bloxchain (repo v2.0.0, engine `EngineBlox.VERSION = "1.1.0"`)**
- Panggilan ke kontrak luar lewat `GuardController`: perlu **3 hal**: `REGISTER_FUNCTION` (signature), `ADD_TARGET_TO_WHITELIST` (selector, target), `ADD_FUNCTION_TO_ROLE`. Cek dengan SDK `flowReadiness(...)`. Guard **hanya memeriksa (target, selector)**, tidak memeriksa parameter, jadi batasan "hanya node miliknya" harus ada di kontrak kita (`msg.sender == bizOwner[node]`).
- Role kustom OPERATOR (runtime role): selector langsung lewat `requestAndApproveExecution` (SIGN dan EXECUTE harus di role **berbeda**, kalau tidak `ConflictingMetaTxPermissions`). Selector milik owner yang ber-time-lock: hanya `EXECUTE_TIME_DELAY_REQUEST/APPROVE`.
- ⚠️ **Time lock satu nilai per akun, dan BasicAccount minimal 1 hari (maks 90).** Video tidak bisa menunjukkan delay habis. Yang bisa: request dibuat Jumat lalu di-approve Sabtu, plus revert `BeforeReleaseTime` kalau di-approve terlalu cepat.
- ⚠️ **Tidak ada N-of-M native.** Quorum 2-of-3 harus dibuat di kontrak kita sendiri.
- Error untuk adegan "rejected": `TargetNotWhitelisted`, `NoPermission`, `NoPermissionForFunction`, `SignerNotAuthorized`, `BeforeReleaseTime`. Kalau kontrak target revert, tx luar **tidak** revert: status `FAILED` + event `TxExecutionResult`.
- Mint di Sepolia ±76.7M gas (gas price Sepolia ±24 wei, praktis gratis). `cloneBlox` mensyaratkan `initialOwner == msg.sender`. EIP-712 domain `Bloxchain`, version dari `protocolVersion()`. Signer harus EOA (tanpa 1271). Pakai `signMetaTransactionWithWallet`, **jangan** `signMessage({raw})`.
- Docs "for AI agents": agen dapat role *requester-only*, *"Never give an agent the Owner, Broadcaster or Recovery role"*, manusia me-review `.bloxmeta.json` lalu execute.

**Hedera testnet**
- ⚠️ **SaucerSwap testnet memakai USDC `0.0.5449`, bukan `0.0.429274`** (tidak ada pool untuk 429274). Pool yang ada likuiditasnya: V1 pool `0.0.2661044` dan V2 pool `0.0.9283328` (fee 3000), keduanya USDC 0.0.5449 / WHBAR `0.0.15058`. Router: V2 SwapRouter `0.0.1414040` (`exactInput`/`exactOutput`, quote via QuoterV2 `0.0.1390002`), V1 RouterV3 `0.0.19264`. WHBAR contract `0.0.15057`.
- Blocky402 `/supported`: `hedera:testnet`, `exact`, feePayer `0.0.7162784`, tanpa batasan aset. Ada bukti on-chain pembayaran USDC 0.0.429274 lewat Blocky402. HTS butuh association/auto-association di penerima.
- ✅ **HIP-1215 scheduled contract call AKTIF di testnet**: system contract `0x16b`, `scheduleCall(address to, uint256 expirySecond, uint256 gasLimit, uint64 value, bytes callData)`. `hasScheduleCapacity(now+600, 1e6)` = true (dicek live). Fungsi ini tidak revert, jadi cek response code.
- ✅ ERC-8004 di Hedera testnet: kedua alamat `0x8004A818…`/`0x8004B663…` berisi proxy ERC-1967 dengan implementasi.
- ✅ Transfer HTS (x402) **muncul sebagai log ERC-20 `Transfer`** di `/contracts/results/logs` (topic = alias EVM akun). SPIKE-4 (ERC-8458 di Hedera) kemungkinan **bisa**.
- Pyth Hedera testnet `0xa2aa501b19aff244d90cc15a4cf739d2725b5729`, feed HBAR/USD `0x3728e5…dfbd`. **Harga on-chain basi ±101 hari**: ambil dari Hermes, dan `updatePriceFeeds` (berbayar) kalau butuh on-chain.

**Halaman prize Hedera (verbatim, poin kunci)**
- Smartest DeFi: *"We're judging how smart and useful your agent is, not how much it makes."* Wajib *"decides on and executes at least one DeFi action on Hedera… such as a trade, order, deposit, repayment or vote"*. Extra: live data/oracle, guardrails atau *"human approval for large moves"*, audit trail HCS, multi-agent, bayar data via x402, ERC-8004/HCS-14.
- Most Profitable: *"earn from real counterparties, pay for its own inference, data and compute, and keep running without you topping it up. The agent with the healthiest books wins."* Extra: mainnet, *"Earning from other teams' agents"*, ledger di HCS, *"Discoverable by other agents through UCP or a directory"*, ERC-8004/HCS-14.

### Koreksi framing ENSIP-28 (WAJIB)
- Security section ENSIP-28: proof hanya membuktikan akun **menyetujui** dikaitkan dengan nama, **bukan** bahwa nama dan akun dikendalikan pihak yang sama. Dua pihak yang berkolusi bisa membuat record yang sama.
- → Jangan bilang "ENSIP-28 membuktikan kontrol bersama". Framing yang benar: **ENSIP-28 adalah pernyataan publik yang ditandatangani (disclosure), dan bond membuat kebohongan dalam pernyataan itu mahal.** Auditor ada justru karena pengungkapan saja tidak cukup.

### Bloxchain: v2.0.0 rilis 2 Des 2026 (breaking)
- sdk v2.0.0–v2.0.2 + contracts v2.0.0: `AccountBlox` → `TestAccount` (hanya untuk teaching), EIP-712 domain per-account. **`BasicAccount` via `BasicFactory` = satu-satunya jalur mint yang didukung.** Pin versi SDK.
- Docs punya panduan "For AI agents", "Approve with an agent's help", **MCP server**, dan `llms.txt` (docs.bloxchain.app). Support lewat GitHub Discussions.
- Repo ETHGlobal lama milik mereka (referensi): https://github.com/PracticalParticle/ETH-Global [S]

### Hedera
- Agent Kit: v4.2.0 (28 Okt: zod 4, `update_topic` expirationTime ISO string), v4.1.1 (22 Okt: **Node 18/20 tidak didukung lagi**, pakai Node 22/24).
- `AccountBalanceQuery` **dihapus dari mainnet** sejak v0.77. Baca saldo dari mirror node (`MirrorNodeAccountBalanceQuery`). https://hedera.com/blog/mirrornodeaccountbalancequery-the-sdk-native-migration-path-for-accountbalancequery/
- Services v0.79 (18 Nov): Pectra precompiles (HIP-1341), Simple Fees, batas topic 2M. EOA code delegation (HIP-1340) masih nonaktif.
- Mirror node v0.167.x (18 Nov), v0.168.0-rc1 (30 Nov): breaking change hanya pada contract call. Endpoint transactions/topics stabil.
- Agent Accounts: early access, testnet publik Q1 2027. **Tidak bisa dipakai sekarang.** Sebut di roadmap.
- Hedera finance templates (20 Nov): https://hedera.com/blog/hedera-finance-templates/ · Scaffold HBAR template winners (19 Okt, ada template multisig governance): https://hedera.com/blog/meet-the-scaffold-hbar-template-bounty-winners/
- x402 di Hedera: **hanya scheme `exact`** (bukan `upto`/batch). Docs: https://docs.hedera.com/solutions/ai/x402

### ENS
- ENSv2 live di mainnet (27 Okt): https://ens.domains/blog/post/ensv2-live-on-mainnet · arsitektur: https://ens.domains/blog/post/ensv2-architecture
- Deployments: https://docs.ens.domains/ens-deployments (Sepolia di-pin ke commit `07e55a0`). Tutorial app dev: https://docs.ens.domains/ensv2/tutorial-app-developers. ensjs ≥5.2.5 `@ensdomains/ensjs/wallet/v2` [S].
- Newsletter #123–#125. **Goldsky indexing ENSv2 sudah live di mainnet + Sepolia** (berguna untuk enumerasi subname). Plugin ENSv2 untuk MetaMask Agent Wallet. zerohuman.eth (layanan agen berbayar yang memverifikasi ENSIP-25).
- `ens-cli`: laporan bertentangan. Riset pertama menemukan `pkg.pr.new/ensdomains/ens-cli`, riset kedua tidak menemukan repo resminya. **Cek saat build. Jangan bergantung padanya.**

### Prior art tambahan yang harus dicek di showcase
- "agentbook.eth" (ETHGlobal NYC 2026): reputasi ENS + Hedera untuk agen [S].
- Assay versi lain di Lisbon 2026 (`assay-26egq`) [S]: kombinasi reputasi agen-ke-agen dengan ENS + Hedera.

### Data untuk slide atau README "Masalah"
- TRM Labs (9 Sep, update 26 Nov 2026): settlement x402 $52.7M menjadi $25.6M setelah screening. Porsi agentic 0.6–7.5% (±$5–11k/bulan). https://www.trmlabs.com/trm-tech-blog/whos-actually-paying-measuring-ai-agent-payments-onchain
- a16z "The honest number…": $24M menjadi ±$3M (Allium), dan $1.6M setelah filter Artemis. https://a16zfrontier.com/posts/article/ai-agent-payments-honest-number
- arXiv 2606.26028 v3 (18 Okt): 73.5–90.6% reviewer ERC-8004 menunjukkan perilaku sybil. https://arxiv.org/abs/2606.26028
- ERC-8004 Hedera testnet: Identity `0x8004A818…BD9e`, Reputation `0x8004B663…8713`. Validation Registry belum ada.

## 9. Workshop 4 Des (transkrip dibaca 6 Des)
- **Jake Hall, "The Trustless Agentic Economy with ERC-8004 and x402"** (youtu.be/HsK1bQSGSdc): tiga pilar (identitas ERC-8004, komunikasi A2A agent card + JSON-RPC, pembayaran x402). Validation Registry ia sebut "the reputation for the reputation" dan mengaku belum mendalaminya; reputasi "very easy to falsify". Feedback URI sebaiknya di-hash atau ditaruh di HCS ("nice to have"). → alih mengisi Validation Registry dengan vonis audit: tepat di celah yang ia sebut.
- **Prem Makeig + Kevin Krone, ENSv2** (youtu.be/sCr12VXB-Ek): record agen = alias, description, avatar, `agent-context`, endpoint (ENSIP-26), alamat, owned accounts (ENSIP-28, "bukan payment address"). Loop verifikasi ENSIP-25 (`agent-registration` menunjuk balik ke registry + agentId). ENSv2 mengganti token ID saat role berubah supaya listing marketplace basi (anti-scam; sejalan dengan listing lock alih). Prem: "why does anyone want to use your agent?"
- **Jacob Hanouna, Bloxchain** (youtu.be/VQoCB836xfA): pemisahan tugas (agent menandatangani niat, peran lain menyiarkan; ia mengusulkan "broadcaster AI agent" yang me-review dulu), alur dua fase dengan time lock (ia menyarankan 30 hari), deny-by-default, peran recovery dan observer.
- **Rubrik juri Hedera** (hedera-dev/hedera-skills, `validate-submission`): Innovation 10, Feasibility 10, Execution 20, Integration 15, Validation 15, Success 20, Pitch 10. Validation dan Execution meminta bukti feedback pasar, model bisnis, roadmap dan GTM.
