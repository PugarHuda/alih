# PLAN: Alih

*Alih* (bahasa Indonesia): mengambil alih, mengalihkan. Seperti di "alih kelola".

> **Agents lie about what they earn. Alih makes an agent's revenue auditable, then lets the business change hands on that number.**

Status: rencana ditulis 3 Des 2026, **sebelum hacking dimulai**. Isinya hanya ide dan riset, **belum ada kode**.
Kode baru boleh ditulis mulai **Jum 4 Des 00:00 WIB**. Submit paling lambat **Sen 7 Des 00:00 WIB**.
Track: **Start from Scratch**. Partner: **Hedera · ENS · ParticleCS (Bloxchain)**. Uniswap tidak dipakai. Prinsip: uang + bukti di Hedera, identitas + kendali di Sepolia (§4).
Rujukan: `ANALISA.md` (§8, §11 kebaruan · §9, §10 primitive · §12 Bloxchain).

---

## 0. Aturan yang tidak boleh dilanggar

1. **Belum ada kode sebelum Jum 00:00 WIB.** Repo baru di-`git init` setelah hacking mulai. File ini dan `ANALISA.md` disertakan di repo dengan catatan "ditulis sebelum event, tanpa kode" (aturan AI/spec-driven: semua planning artifact wajib di-commit).
2. **Tidak ada kode dari Batas.** Yang boleh dipakai ulang hanya pengetahuan: address, role bit, gotcha, dan pola test. Semua ditulis ulang.
3. **Commit kecil-kecil sejak jam pertama.** Batas: 106 dari 172 commit terjadi di hari deadline. Jangan diulang.
4. **`AI_USAGE.md`** mencatat file atau bagian mana yang dibantu AI, plus prompt dan spec.
5. **Video 2–4 menit, suara asli** (TTS dilarang), tidak di-speed-up, minimal 720p, tidak direkam pakai HP.
6. **Setiap angka di README dihasilkan oleh test**, bukan diketik tangan.

---

## 1. Masalah (dengan bukti)

- TRM Labs: hanya **0,6–7,5%** commerce x402 yang benar-benar dilakukan agen.
- Filter wash Artemis: volume x402 $24M per 30 hari menjadi **$1,6M** setelah difilter.
- Filter yang ada hanya menangkap self-trade dan dana yang berputar. **Pembayaran dari wallet lain milik owner (pihak berelasi) tidak terdeteksi.**
- Draft "agent income statement" (kasus agen Bucks #8811): hanya bisa mengecualikan alamat owner yang **terdaftar**. Dari 30,33 USDG, hanya 3 yang berasal dari pelanggan eksternal.
- arXiv 2606.26028: 98,7–100% feedback ERC-8004 tidak memiliki proof of payment.
- Prize Hedera sendiri mensyaratkan: *"Revenue must come from counterparties other than the builder."* Itu masalah yang sama.

**Akibatnya**: bisnis agen tidak bisa dinilai, didanai, atau dijual dengan harga yang masuk akal, karena angka pendapatannya tidak bisa dipercaya.

## 2. Jawaban Alih (empat lapis)

| Lapis | Apa | Di mana ditegakkan |
|---|---|---|
| **Pengungkapan** | Setiap bisnis agen mendaftarkan semua akun yang dioperasikannya di ENS (`accounts[296]`, ENSIP-28, data record) dengan consent EIP-712. Pembayaran dari akun yang diungkapkan **otomatis tidak dihitung** sebagai pendapatan | ENSv2 (Sepolia) |
| **Kendali** | Record bisnis hanya bisa diubah oleh akun **Bloxchain** bisnis itu. Operator agen boleh langsung *menambah* pengungkapan. *Menghapus* pengungkapan atau mengganti `payTo` wajib owner + time lock. Endpoint diubah key agen langsung lewat EAC (hanya record itu) | Bloxchain + `AlihRegistry` + EAC resolver per bisnis (Sepolia) |
| **Jaminan** | Penjual mengunci **bond dalam USDC** di `AlihCourt`. Agen menukar HBAR hasil usahanya ke USDC di SaucerSwap untuk itu | `AlihCourt` (Hedera EVM) + SaucerSwap |
| **Audit** | Agen auditor menelusuri asal dana pembayar di mirror node Hedera (pembuat akun, sumber dana, allowance). Bukti valid berarti bond di-slash ke auditor | Verifier deterministik + quorum 2-of-3 di `AlihCourt` |
| **Pasar** | Laba-rugi **teraudit** menjadi dasar harga. Pembeli menukar HBAR→USDC di SaucerSwap lalu menawar (escrow). `acceptBid` membuka jendela challenge dan **menjadwalkan `settle()` sendiri lewat HIP-1215** | `AlihMarket` (Hedera EVM) |
| **Pengalihan** | Setelah `settle()` di Hedera, kendali nama di Sepolia pindah ke akun Bloxchain pembeli (tanda tangan quorum 2-of-3 yang sama), `accounts[*]` penjual dihapus, lalu klien x402 otomatis membayar ke pemilik baru karena `payTo`/endpoint dibaca dari ENS setiap kali bayar | `AlihRegistry` (Sepolia) |
| **Direktori** | Agen x402 tim lain yang **opt-in** didaftarkan sebagai `<team>.alih.eth` dan diaudit dengan verifier yang sama | ENSv2 + web |

**Prinsip pembagian chain (keputusan 3 Des): uang dan bukti di Hedera, identitas dan kendali di Sepolia.** Setiap sponsor memegang satu fungsi yang tidak bisa dihapus:
- **Hedera**: semua uang (x402, bond, bid, escrow, slash, settle) + semua bukti (mirror node, HCS). Tanpa Hedera tidak ada bukti pembuat akun dan tidak ada uang untuk dijaminkan.
- **ENS**: daftar pengungkapan yang mengubah angka P&L + alamat pembayaran/endpoint yang berpindah saat bisnis dijual.
- **Bloxchain**: aturan siapa boleh mengubah daftar pengungkapan dan alamat pembayaran. Ini yang membuat angka teraudit tidak bisa digelembungkan diam-diam oleh key agen.

Kebaruan yang diklaim (direvisi 3 Des setelah cek Assay Lisbon): **yang diaudit adalah PENDAPATAN penjual sendiri (pembayaran dari pihak berelasi yang tidak diungkapkan), bukan output layanannya, dan hasil audit itu dipakai sebagai harga pengalihan bisnis agen.** ENSIP-28 adalah daftar pengungkapan. Bond + challenge membuat berbohong di daftar itu mahal.
Bond/challenge/slash **bukan** klaim baru (Assay Lisbon sudah memakainya untuk klaim output). Sebut Assay secara terbuka di pitch.

**Bukti dengan data asli (keputusan 3 Des):** selain `ramai` (antagonis yang disetting, hanya untuk adegan slash), Alih mengaudit **agen x402 tim lain di hackathon ini yang opt-in** (mis. deepluckdust `0.0.11709853`), lalu menerbitkan direktori + P&L teraudit. Ini menjawab pertanyaan "shared directory" di `#partner-hedera`, dan biaya audit dari tim lain = revenue eksternal asli. **Aturan: tidak pernah melabeli tim lain tanpa persetujuan mereka.** Agen yang tidak opt-in tidak ditampilkan.

**Konsekuensi spec ENSIP-28 (dibaca 3 Des):**
- Disclosure = **data record** `accounts[296]` (Hedera testnet EVM chain id) berisi **alamat EVM** akun Hedera. Hanya akun **ECDSA** yang bisa memberi consent EIP-712 (ED25519 tidak bisa ecrecover). Verifier: akun ED25519 pembayar tidak bisa "diungkapkan", sehingga **jumlahnya tetap dihitung sebagai revenue sampai auditor membuktikan sebaliknya**. Ditulis di README.
- *"Proofs survive a transfer of the ENS name"* → pada pengalihan bisnis, consent akun penjual **tetap menempel** di nama. Langkah re-attest pembeli **wajib**, dan `AlihMarket.settle()` menghapus `accounts[*]` penjual sebelum owner baru menulis daftarnya sendiri. Ini poin ENS yang kuat: kita menangani celah yang ditulis spec-nya sendiri.

**Posisi terhadap standar (ditambahkan 3 Des):**
- **ERC-8458 Agent Income Statements** (merged 1 Des 2026) mengakui di Security Considerations-nya bahwa uang owner dari wallet lain *tidak bisa dibedakan* dari pendapatan pelanggan. Penulisnya juga menolak label "owner" karena owner diuntungkan kalau melabeli dengan salah. **Alih = "reader" yang diminta spec ERC-8458 sendiri** (*"Readers that want income should treat addresses linked to the owner as the owner's: addresses whose funds came from the owner…"*, dan *"Each reader derives the kinds instead"*), ditambah bond + challenge, dengan bukti E1/E2 dari Hedera. ERC-8458 itu EVM-only: **jangan janjikan `kopi` menerbitkan statement ERC-8458** kecuali SPIKE-4 lolos. Kalau lolos, itu bonus.
- **ENSIP-28 ≠ bukti kontrol bersama.** Spec-nya sendiri bilang proof hanya berarti akun *menyetujui* dikaitkan. Framing yang benar: ENSIP-28 = **pernyataan publik yang ditandatangani**, dan bond membuat kebohongan di dalamnya mahal. Auditor ada justru karena pengungkapan saja tidak cukup.
- **Juri Hedera** (Jake Hall, workshop 2 Des): untuk Most Profitable, juri akan memeriksa *"is it all coming from the same account or accounts which are related"*. Alih mengotomatiskan pemeriksaan itu. Ini kalimat pembuka pitch Hedera.
Yang **tidak** diklaim baru: jual-beli agen, identitas ENS untuk agen, x402.

## 3. Matriks kompetitor (wajib ada di README, pola Batas)

| Sistem | Yang dilakukan | Yang tidak dilakukan |
|---|---|---|
| Assay (ETHOnline 2026, Bazantic 3rd) | Vonis heuristik atas *review* ERC-8004 (11 detektor) | Tidak mengaudit pendapatan. Tidak ada pengungkapan, bond, atau challenge. Bisa diakali sybil yang sabar |
| Filter wash Artemis / TRM / Allium | Statistik volume x402 | Tidak menangkap wallet berelasi terpisah. Tidak ada konsekuensi on-chain |
| **ERC-8458** Agent Income Statements (merged 1 Des 2026; agen Bucks #8811) | Format standar income statement agen | Hanya mengecualikan alamat owner yang terdaftar. Spec mengakui uang owner dari wallet lain tidak terbedakan. **Alih membangun di atasnya** |
| Agentbook.eth (ETHGlobal NYC 2026, `agentbook-eth-qwix7`) ✅ dicek | Profil ENS + kredensial HTS Hedera + skor reputasi di Google BigQuery | Reputasi off-chain (BigQuery), bukan audit pendapatan. Tidak ada bond atau challenge |
| **Assay (ETHGlobal Lisbon 2026, `assay-26egq`)** ✅ dicek, **paling dekat secara mekanisme** | ENS manifest + reputasi, bayar per call di Hedera, **bond + challenge + slash** atas klaim *output layanan* (skor rug-pull) yang diverifikasi ulang dari The Graph | Mengaudit *jawaban* yang dijual, bukan *pendapatan* penyedia. Tidak menangkap wallet berelasi. Tidak ada pengalihan bisnis. Belum ada deposit challenger (Alih punya). **Pitch harus menyebut perbedaan ini secara eksplisit** |
| ClawPump, ens8004.xyz, SeiAgent | Jual-beli agen / nama | Harga tanpa pendapatan teraudit. Tidak ada jendela challenge |
| Moss, Metaplex Agent Finance, Virtuals | Token revenue share agen | Revenue yang dibagi tidak diaudit |
| Capsule (ENSv2 runner-up 2026), Batas | Recall/kill switch agen via ENS | Tidak menyangkut pendapatan atau pengalihan |

---

## 4. Arsitektur (versi 3 Des sore: uang di Hedera, identitas di Sepolia)

```
┌──────────────── Sepolia: IDENTITAS + KENDALI ─────────────────────────────┐
│ ENSv2 alih.eth → <biz>.alih.eth (token dipegang AlihRegistry selamanya)    │
│   DATA:  accounts[296] + proof (ENSIP-28) · payment-preference (ENSIP-31)  │
│   TEXT:  agent-context, agent-endpoint[mcp|web] (ENSIP-26)                 │
│          agent-registration[<8004 Hedera>][<id>] (ENSIP-25)                │
│ AlihRegistry (ERC1155Holder, ROLE_REGISTRAR di UserRegistry alih.eth)      │
│   resolver PER BISNIS (PermissionedResolver proxy, admin = AlihRegistry)   │
│   EAC: key agen → setText agent-endpoint[*]/agent-context SAJA (langsung)  │
│        key agen → setData accounts[296] = revert (rejected ENS)            │
│   controller[node] = akun Bloxchain bisnis                                 │
│   addDisclosure               → hanya dari controller (operator OK)        │
│   removeDisclosure / setPayTo → hanya dari controller (owner+timelock)     │
│   transferController / prune(node, quorumSigs[2/3], hederaTx)              │
│   (transfer: cabut EAC key lama, beri ke key agen pembeli, atomik)         │
│ Bloxchain BasicAccount per bisnis (kopi, ramai):                           │
│   owner = manusia pemilik · OPERATOR (runtime role) = key agen             │
│   rejected: operator → removeDisclosure/setPayTo = NoPermission            │
│             approve sebelum waktunya = BeforeReleaseTime                   │
└────────────────────────────────────────────────────────────────────────────┘
          ▲ quorum 2-of-3 menandatangani event Settled / Verdict (Hedera) → Sepolia
┌──────────────── Hedera testnet: UANG + BUKTI ──────────────────────────────┐
│ x402 (Blocky402, scheme exact, harga dalam HBAR)                           │
│   kopi menjual "HBAR risk brief" · audit menjual audit · bayar input x402  │
│ AlihCourt (EVM): bond USDC 0.0.5449, challenge + deposit penantang,        │
│   vote 2-of-3 reviewer (dihitung di kontrak), slash / refund               │
│ AlihMarket (EVM): list (wajib bond) → bid escrow USDC → acceptBid          │
│   → scheduleCall(settle, akhir jendela) via HIP-1215 (0x16b) → Settled     │
│ SaucerSwap V2 (0.0.1414040): HBAR→USDC 0.0.5449 untuk bond (kopi/ramai)    │
│   dan untuk bid (beli). Keputusan: Pyth Hermes + P&L teraudit + guardrail  │
│ Agent Kit 4.2 (runtime 4 agen): plugin core + saucer-swap + pyth,          │
│   policy kustom (AbstractPolicy): batas swap/bid, payTo harus = ENS live   │
│   HcsAuditTrailHook → topic keputusan; bid > batas = ScheduleCreate        │
│   (native, key 2-of-2 agen+manusia) → manusia ScheduleSign / kedaluwarsa   │
│ Direktori: /.well-known/ucp per bisnis + Blocky402 bazaar + *.alih.eth     │
│ HCS: ledger (submitKey, memo hcs-2:0:0) · hash verifier · log keputusan    │
│ ERC-8004 Hedera (0x8004A818…): identitas 4 agen + hasil audit sbg feedback │
│ Mirror node: sumber bukti E1/E2/E3 (pembuat akun, pendana, allowance)      │
└────────────────────────────────────────────────────────────────────────────┘
┌──────────────── off-chain (Vercel) ────────────────────────────────────────┐
│ verifier/ (pure function, bisa dijalankan ulang siapa pun) · web dashboard │
│ klien x402 kita: resolve <biz>.alih.eth → endpoint + payTo SETIAP bayar    │
└────────────────────────────────────────────────────────────────────────────┘
```

### Kenapa setiap integrasi tidak bisa dihapus (uji "hapus lalu lihat apa yang rusak")
| Integrasi | Kalau dihapus |
|---|---|
| Mirror node Hedera (E1/E2) | Tidak ada bukti pihak berelasi. Produk hilang |
| x402 Hedera | Tidak ada revenue/biaya untuk diaudit, dan agen tidak membayar input sendiri |
| SaucerSwap | `kopi` tidak bisa memasang bond USDC dari HBAR hasil usahanya. `beli` tidak punya USDC untuk menawar |
| HIP-1215 schedule | `settle()` butuh keeper terpusat |
| HCS | Ledger dan hash verdict tidak bisa diperiksa publik |
| ERC-8004 (Hedera) | Hasil audit tidak bisa dibaca agen lain secara standar. ENSIP-25 tidak punya pasangan |
| ENSIP-28 | Tidak ada daftar pengungkapan, jadi P&L tidak bisa dibedakan dari self-dealing yang diakui |
| ENSIP-26/31 | Setelah bisnis dijual, pembayaran tetap mengalir ke penjual lama |
| Bloxchain | Key agen bisa menghapus pengungkapan (menggelembungkan revenue) atau membelokkan `payTo` tanpa review |
| ENSv2 EAC (resolver per bisnis) | Key agen memegang semua record, termasuk `accounts[296]`, atau setiap ganti endpoint harus lewat owner. Saat dijual tidak ada pencabutan hak edit yang atomik |
| Agent Kit policy + HcsAuditTrailHook | `beli` bisa swap/bid melebihi batas atau membayar `payTo` yang tidak cocok dengan ENS, dan keputusan tidak bisa diaudit |
| Native Scheduled Tx (HIP-423) | Bid besar keluar tanpa persetujuan manusia yang tercatat on-chain |

### Keputusan desain yang terkait
- **Aset**: x402 dihargai dalam **HBAR** (aset `0.0.0`, terbukti dipakai tim lain lewat Blocky402). Bond dan bid dalam **USDC `0.0.5449`** karena hanya token ini yang punya pool di SaucerSwap testnet. USDC `0.0.429274` tidak dipakai. P&L dinilai dalam USD dengan harga Hermes pada consensus timestamp.
- **Time lock Bloxchain minimal 1 hari** (BasicAccount). Request `removeDisclosure`/`setPayTo` dibuat **Jumat**, di-approve **Sabtu** untuk video. Adegan rejected: operator mencoba (`NoPermission`) dan approve terlalu cepat (`BeforeReleaseTime`).
- **Bloxchain tidak punya N-of-M native**, jadi quorum 2-of-3 dihitung di `AlihCourt`/`AlihRegistry` (ecrecover tiga reviewer: `audit`, auditor kedua, manusia).
- **Guard Bloxchain hanya memeriksa (target, selector)**. Batasan "hanya node milik sendiri" ditegakkan `AlihRegistry` (`msg.sender == controller[node]`).
- **Jembatan Hedera → Sepolia = quorum yang sama dengan pengadilan.** Ditulis jujur di "does not bound": bukan bukti trustless. Roadmap: state proof Hedera.
- **Uniswap dibuang** dari rencana (bukan prize, dan hanya tempelan).
- **EAC tidak bisa dibatasi per nama di resolver bersama** (docs: *"They are not restricted to one name"*). Jadi setiap bisnis punya **PermissionedResolver sendiri** (proxy via VerifiableFactory, admin = `AlihRegistry`). Key agen dapat `grantSetterRoles(setText(…,'agent-endpoint[mcp]',…))` + `agent-context` + `agent-endpoint[web]`. `accounts[296]`, proof, `payment-preference` hanya bisa ditulis `AlihRegistry`. Ini memenuhi ide sponsor ENS "EAC: delegasikan hak edit record tertentu ke agen", dan `setEndpoint` tidak perlu lewat Bloxchain lagi.
- **`AlihRegistry` wajib `ERC1155Holder`**: `register()` di UserRegistry memanggil `onERC1155Received`, kontrak tanpa itu revert.
- **Pangkas (prune)**: verdict terbukti → quorum → `AlihRegistry.prune(node)`: cabut EAC key agen, set text `alih.status=pruned`, hapus dari direktori. Nama **tidak** di-unregister supaya jejak bukti (ENSIP-25 → ERC-8004) tetap bisa di-resolve. Cocok dengan ide sponsor "prune the weak ones".
- **⚠️ Bloxchain: owner TIDAK boleh diberi `SIGN_META_APPROVE`** untuk `removeDisclosure`/`setPayTo`. Jalur meta-approve sengaja tidak memeriksa releaseTime (*"intentionally NOT enforced"*), jadi time lock bisa dilompati. Approve hanya lewat `approveTimeLockExecution` langsung (dari Bloxchain Platform, tab Pending, tombol Wallet). Ini ditulis di README sebagai temuan keamanan.
- **Persetujuan manusia untuk langkah besar (Hedera)**: `beli` memegang float kecil di akun hot. Bid di atas batas dibiayai dari akun vault ber-key `KeyList` 2-of-2 (key agen + key manusia): agen membuat `ScheduleCreateTransaction`, manusia `ScheduleSignTransaction`, tanpa tanda tangan = kedaluwarsa. Pembagian: HIP-1215 untuk otomatisasi (`settle`), native schedule untuk persetujuan.
- **Guardrail = policy Agent Kit di kode jalur eksekusi**, bukan prompt: `AbstractPolicy.shouldBlockPostParamsNormalization` memblokir swap > batas, slippage > batas, dan transfer ke alamat ≠ `payTo` hasil resolve ENS saat itu. Setiap tool call dicatat `HcsAuditTrailHook` ke topic keputusan.
- **Swap = tool kita sendiri, bukan `swap_v2_tool` plugin.** `saucer-swap-plugin` 0.3.1 mengirim swap dengan `amountOutMinimum: 0` (README-nya sendiri: *"No slippage limit"*). `beli`/`kopi` memakai plugin hanya untuk discovery + `get_swap_quote_v2_tool`, lalu memanggil SwapRouter `exactInput` sendiri dengan `amountOutMinimum = quote × (1 − batas slippage)` dan deadline. Ini jadi satu baris di README §Decision ("kenapa agen kami tidak memakai tool swap bawaan").
- **Kontrak Hedera yang memegang USDC HTS harus di-associate** ke `0.0.5449` (deploy dengan `maxAutomaticTokenAssociations` > 0, atau `associateToken` sekali di constructor). Transfer memakai facade ERC-20 token (`transferFrom` dari pembeli, `transfer` keluar) yang hanya dipanggil dari fungsi internal. Tidak ada fungsi transfer publik (PSA Hedera 5 Okt 2026). Kalau butuh HTS system contract: `hiero-contracts` v0.2.0.
- **Direktori untuk "UCP or a directory"**: tiap bisnis menerbitkan `/.well-known/ucp` (UCP 2026-08-25, transport `rest`/`mcp`, payment handler x402-hedera sebagai extension, ditulis jujur) + terdaftar di Blocky402 bazaar + `*.alih.eth`. HOL Registry Broker = stretch.
- **Reverse name**: tiap EOA agen memanggil `DefaultReverseRegistrar.setName` di Sepolia, dan record `addr` default (coinType `0x80000000`) diisi, sehingga alamat agen tampil sebagai nama. Hedera 296 bukan rollup, jadi tidak ada reverse khusus 296.

> **SPIKE-1b (jam pertama)**: *(pra-cek 3 Des 21:00: `ETHRegistrar.isAvailable("alih")` = **true** di Sepolia. Cadangan `alihmarket` juga true.)* fork test Sepolia: register `alih.eth`, buat subregistry, mint subname ke `AlihRegistry` (cek acceptance ERC-1155), lalu `AlihRegistry` → `setText`/`setData` berhasil, dan non-controller ditolak.
> **SPIKE-5 (jam pertama)**: *(pra-cek 3 Des 21:00: precompile `0x16b` sudah dipanggil di testnet. `hasScheduleCapacity(uint256,uint256)` `0xdfb4a999` sukses 18 Nov, panggilan lain 25 Nov sukses dengan gas 36.512. Selector: `scheduleCall` `0x6f5bfde8`, `deleteSchedule` `0x72d42394`. Eksekusi terjadwal tetap harus dibuktikan sendiri.)* di Hedera testnet, deploy kontrak kecil yang memanggil `scheduleCall` (0x16b) ke dirinya sendiri, lalu cek di mirror node bahwa panggilan terjadwal tereksekusi.
> **SPIKE-6**: quote QuoterV2 `0.0.1390002` HBAR→USDC 0.0.5449 di pool V2 `0.0.9283328`, lalu swap kecil dengan akun `beli`. ✅ **Bagian quote terjawab 3 Des 20:45 (eth_call read-only via Hashio)**: `quoteExactInputSingle(WHBAR 0x…3ad2 → USDC 0x…1549, 10 HBAR = 1e9 tinybar, fee 3000)` = **23.42 USDC**, gas estimate 82k. Harga testnet tidak realistis (HBAR jauh di atas harga mainnet), jadi USDC untuk bond murah didapat. Catatan: `cast call` langsung ke Hashio gagal ("failed to determine network family"). Pakai `cast calldata` + curl `eth_call`, atau RPC lain. Swap sungguhan tetap Jumat.

### (Arsip, tidak dipakai lagi) SPIKE-1 terjawab dari source (repo Bloxchain commit `7f460af`, 2 Des 2026)
Fakta dari `contracts/core/security/SecureOwnable.sol`, `docs/secure-ownable.md`, `contracts/core/pattern/Account.sol`:

| Fakta | Sumber |
|---|---|
| `transferOwnershipRequest()` **hanya boleh dipanggil oleh recovery**. Penerima owner = **alamat recovery saat request** (di-snapshot) | SecureOwnable.sol:110–126 |
| `transferOwnershipDelayedApproval` = owner **atau** recovery, **setelah time lock** | :136–139 |
| `transferOwnershipCancellation` = **hanya recovery saat ini** | :158–161 |
| ⚠️ `transferOwnershipApprovalWithMetaTx` = owner menandatangani + broadcaster mengirim, **time lock TIDAK berlaku** | :146–149, docs "Important" |
| ⚠️ `updateRecoveryRequestAndApprove` = owner + broadcaster bisa **mengganti recovery seketika, tanpa time lock, bahkan saat transfer pending**. Recovery lama langsung kehilangan hak cancel | docs §4 "Threat model" |
| Signature meta-tx = **ECDSA** (kontrak tidak bisa menjadi signer owner) | docs meta-tx |
| `Account` hanya punya `receive()` untuk ETH. **`fallback()` me-revert semua call lain**, sehingga **tidak bisa menerima ERC-1155/721** (token nama ENSv2) | Account.sol:73–84 |
| Clone dari factory **immutable** | deployment docs |

**Konsekuensi untuk desain:**
1. **Bond TIDAK boleh disimpan di Treasury milik penjual.** Owner + broadcaster bisa mengganti recovery tanpa time lock lalu menarik bond. Bond pindah ke **`AlihCourt` (escrow kontrak biasa)**, terkunci sampai listing selesai + jendela challenge.
2. **Time lock Bloxchain melindungi PEMBELI, bukan pasar.** Penjual (owner) bisa mempercepat approve via meta-tx. Jadi **pembayaran ke penjual ditahan di `AlihMarket`**, dan baru dilepas di `settle()` kalau: (a) `Treasury.owner() == buyer`, (b) jendela challenge lewat tanpa verdict "terbukti", (c) nama ENS masih dipegang NameHolder milik Treasury itu.
3. **Alur pengalihan yang cocok dengan semantik Bloxchain:**
   1. Penjual (owner + broadcaster, meta-tx) **mengganti recovery = pembeli**. Ini syarat listing yang dicek `AlihMarket` (`getRecovery() == buyer`).
   2. Pembeli (recovery) memanggil `transferOwnershipRequest()`. Ini **ditahan oleh time lock** (review-before-settle).
   3. Selama time lock: auditor mengajukan challenge ke `AlihCourt`. Kalau terbukti, pembeli (recovery) memanggil `transferOwnershipCancellation()`, `AlihMarket` me-refund pembeli, dan bond penjual di-slash ke auditor.
   4. Kalau bersih: pembeli memanggil `transferOwnershipDelayedApproval()`, pembeli menjadi owner, lalu `AlihMarket.settle()` membayar penjual (dikurangi fee).
   5. Pembeli merotasi broadcaster (operator lama kehilangan akses submit) dan me-re-attest ENSIP-25/28.
   Agen `beli` yang menjalankan cancel/approve otomatis berdasarkan verdict, sehingga ada aktor yang **memutuskan**.
4. **Treasury tidak bisa memegang token nama ENSv2**, jadi dipakai kontrak kecil **`NameHolder`** (ERC-1155 receiver) yang memegang token dan role nama. `NameHolder` hanya mau dipanggil oleh Treasury-nya (`msg.sender == treasury`). Treasury memanggil `NameHolder` lewat GuardController (target + selector di-whitelist). Kendali nama mengikuti owner Treasury tanpa perlu mengubah Account (tidak perlu custom account, tetap memakai BasicFactory resmi).
5. **Allowed vs rejected** tetap alami: role OPERATOR (key agen) boleh memanggil `NameHolder.setEndpoint` dan membayar vendor yang di-whitelist (ERC-20 `transfer` ke target tertentu). `NameHolder.setAddr` / transfer treasury ke alamat lain = **revert GuardController**.
6. Threat model yang diakui (README): kalau owner + broadcaster penjual sama-sama jahat sebelum listing, mereka bisa mengubah apa pun di Treasury. Karena itu **uang pembeli dan bond tidak pernah ada di Treasury**, melainkan di `AlihMarket` / `AlihCourt`.


### Model data pendapatan (verifier)
Input: akun Hedera bisnis, jendela waktu, dan daftar akun yang diungkapkan (dibaca live dari ENSIP-28).
Langkah (pure function, di-pin ke consensus timestamp):
1. Semua transfer masuk ke akun bisnis (mirror node `/transactions?account.id=`) = **gross**.
2. Dikurangi pembayaran dari akun yang **diungkapkan** = **arm's-length claimed**.
3. Bukti pihak berelasi yang tidak diungkapkan (diajukan auditor), dengan tiga jenis bukti:
   - **E1 Pembuat akun**: akun pembayar dibuat oleh akun bisnis atau akun yang diungkapkan. *SPIKE-2 terjawab, lihat di bawah.*
   - **E2 Sumber dana**: ≥X% saldo pembayar sebelum membayar berasal dari akun bisnis/terungkap dalam ≤N hop.
   - **E3 Allowance**: pembayar memakai allowance (HIP-336) yang diberikan oleh akun bisnis/terungkap.
4. **Audited revenue** = claimed − pembayaran dari pembayar yang terbukti berelasi.
5. Output: JSON kanonik + hash, dipublikasikan ke HCS. Hash dikutip di challenge `AlihCourt` (Hedera).

### ✅ SPIKE-2 terjawab: cara menemukan "pembuat akun" di mirror node (dicek live di testnet, 3 Des 2026)

| Langkah | Endpoint | Field |
|---|---|---|
| 1. Waktu pembuatan akun | `GET /api/v1/accounts/{id}?transactions=false` | `created_timestamp` (juga `evm_address`, `alias`, `key._type`) |
| 2. Record pembuatan | `GET /api/v1/transactions?timestamp={created_timestamp}` | `name=CRYPTOCREATEACCOUNT`, `entity_id` = akun baru, `nonce` |
| 3a. Dibuat eksplisit (`nonce=0`) | (record yang sama) | **pembuat = prefix `transaction_id`** (`0.0.X-…`), saldo awal = transfer dari payer ke `entity_id` |
| 3b. Auto-create via transfer ke alias (`nonce≥1`, child record) | `GET /api/v1/transactions/{transaction_id}` | record parent `CRYPTOTRANSFER` (`nonce=0`): **payer = pembuat**, transfer negatifnya = **pendana awal** |
| 3c. Lazy-create via transaksi EVM (`ETHEREUMTRANSACTION`) | `GET /api/v1/contracts/results/{timestamp}` | payer = **operator relay (bukan bukti!)**. Pengirim asli = field `from`. *Belum ketemu contoh live dari 40 tx EVM terakhir, jadi diverifikasi saat build* |

Contoh nyata:
- `0.0.7162784` (fee payer Blocky402) dibuat via `CRYPTOCREATEACCOUNT` oleh `0.0.1339` dengan saldo awal 100 HBAR.
- `0.0.11708151` di-auto-create (child `nonce=1`) oleh parent `CRYPTOTRANSFER` dari `0.0.2` sebesar 10 HBAR.

Aturan verifier:
- Bukti E1 sah **hanya** jika pembuat/pendana awal ∈ {akun bisnis, akun di ENSIP-28 bisnis itu} (langsung, atau ≤N hop lewat E2).
- Pembuat berupa faucet/sistem (`0.0.2`, portal `0.0.1339`, operator relay) **bukan bukti**. Daftar pengecualian disimpan di repo dan di-test.
- Semua query di-pin ke `consensus_timestamp` dan respon mirror node disimpan sebagai fixture, sehingga verdict bisa dijalankan ulang byte-per-byte.
- Hedera menyimpan pembuat akun **secara native** di record transaksi. Di EVM biasa, data ini tidak ada tanpa indexer. Ini alasan teknis kenapa audit dilakukan di Hedera.

Batas yang jujur (README "What Alih does not bound"): wallet berelasi yang didanai lewat CEX/bridge tidak meninggalkan jejak, sehingga tidak bisa dibuktikan. Alih **menaikkan biaya berbohong** (bond hilang kalau ketahuan), bukan mendeteksi semuanya.

### Arbitrase (AlihCourt)
- Challenge = `(bizName, evidenceType, payerAccount, txIds[], verifierHash)` + bond kecil dari penantang (anti-spam).
- Verdict v1: **quorum 2-of-3 dihitung di `AlihCourt`** (dua agen auditor independen + satu manusia). Masing-masing menjalankan verifier yang sama dan menandatangani hash hasilnya (ECDSA).
- Terbukti: bond penjual di-slash ke penantang, `AlihMarket` me-refund pembeli dan membatalkan `settle()` terjadwal (`deleteSchedule`). Tidak terbukti: deposit penantang diberikan ke penjual.
- Roadmap: verifikasi trustless (state proof Hedera/block stream HIP-1081), di luar scope.

---

## 5. Aktor (agen) dan alur demo

| Aktor | Chain | Peran | Track |
|---|---|---|---|
| `kopi.alih.eth` (bisnis jujur) | Hedera + Sepolia | Menjual "HBAR risk brief" (Pyth Hermes + LLM) via x402 dalam HBAR. Membayar input sendiri via x402 (data dari tim lain). **Swap HBAR→USDC di SaucerSwap untuk memasang bond** saat listing | Hedera Most Profitable + Smartest DeFi |
| `ramai.alih.eth` (bisnis curang) | Hedera + Sepolia | Menggelembungkan pendapatan lewat 2 wallet ECDSA tersembunyi (dibuat dan didanai dari akunnya sendiri), tidak diungkapkan di ENSIP-28 | Antagonis demo |
| `audit.alih.eth` (auditor) | Hedera + Sepolia | Menjual audit via x402 (termasuk ke tim lain yang opt-in), mengajukan challenge, menerima bounty. Menerbitkan hasil audit sebagai feedback ERC-8004 | Hedera Most Profitable |
| `beli.alih.eth` (pembeli) | Hedera + Sepolia | Membaca P&L teraudit, menilai (DCF sederhana + batas harga), **swap HBAR→USDC di SaucerSwap untuk mendanai bid**, menawar, membatalkan kalau challenge terbukti. Log keputusan di HCS | Hedera Smartest DeFi |

**Skenario video (target 3:50)**
1. *Cold open* (angka hero): "`ramai` mengklaim N HBAR pendapatan. Setelah audit: sebagian kecil. Dua wallet tersembunyi terbukti. Bond USDC pindah ke auditor."
2. Masalah (3 kalimat + kutipan TRM/Bucks/ERC-8458).
3. `kopi` melayani pembeli asli via x402. Klien me-resolve `kopi.alih.eth` → endpoint + `payTo` live. Terlihat di HashScan dan ledger HCS.
4. Records ENS di-resolve live: ENSIP-28 (pengungkapan), 26, 25 ↔ ERC-8004 Hedera, 31.
5. `ramai` swap HBAR→USDC, pasang bond, listing. `beli` menilai, swap, menawar (policy Agent Kit menolak satu bid di atas batas, lalu bid itu jadi ScheduleCreate yang ditandatangani manusia). `acceptBid` → `settle()` terjadwal via HIP-1215 (terlihat di HashScan).
6. `audit` menelusuri E1 + E2, challenge, quorum 2-of-3, **slash + refund + schedule dibatalkan**.
7. Bloxchain allowed vs rejected: operator `kopi` menambah pengungkapan ✅. Operator mencoba menghapus pengungkapan ❌ `NoPermission`. Owner approve terlalu cepat ❌ `BeforeReleaseTime`. Request yang dibuat Jumat di-approve owner dari **Bloxchain Platform (tab Pending)** ✅. ENS EAC: key agen ganti `agent-endpoint[mcp]` ✅, key agen menulis `accounts[296]` ❌ (revert resolver).
8. Direktori: agen tim lain yang opt-in, dengan P&L teraudit asli.
9. `kopi` dijual bersih: `settle()` jalan sendiri, quorum memindahkan controller di Sepolia, `accounts[*]` lama terhapus, pembayaran x402 berikutnya mengalir ke pemilik baru **tanpa ubah kode klien**.
10. Penutup + live app.

---

## 6. Tabel requirement per prize (diisi selama build, pola Batas)

### Hedera: Most Profitable Agent
| Syarat (kutipan) | Bukti |
|---|---|
| Agent with its own Hedera account that both earns and spends | akun `kopi` & `audit` (HashScan). Tanpa top-up dari builder: biaya dibayar dari revenue |
| ≥1 payment for work done + pays ≥1 own input | tx x402 masuk dan keluar |
| Revenue & cost ledger, viewable on HashScan | topic HCS + tabel di README |
| Revenue from counterparties other than the builder | **Alih sendiri buktinya**: P&L teraudit + daftar pengungkapan ENSIP-28. Revenue `audit` = fee audit dari agen tim lain yang opt-in (direktori) |
| README setup, architecture, economic model + video ≤5 min | README §Economics |
| Extra: mainnet · earning from other teams' agents · ledger on HCS · UCP/directory · ERC-8004/HCS-14 | audit untuk tim lain (opt-in) ✅, ledger HCS ✅, **direktori `*.alih.eth` + `/.well-known/ucp` + Blocky402 bazaar** ✅, ERC-8004 Hedera ✅, mainnet x402 `kopi`/`audit` (Blocky402 mainnet hidup, fee kecil) |

### Hedera: Smartest DeFi Agent
| Syarat | Bukti |
|---|---|
| AI agent decides & executes ≥1 DeFi action on Hedera | `beli`: swap HBAR→USDC (SaucerSwap V2) + bid escrow (order) + cancel. `kopi`: swap untuk bond. Semua dipicu keputusan, bukan skrip |
| README: how it decides | §Decision: DCF atas revenue **teraudit** (bukan klaim), harga Hermes, batas harga, batas slippage, persetujuan manusia untuk bid besar |
| Extra: live data · guardrails · HCS audit trail · multi-agent · x402 data · ERC-8004 | Pyth Hermes + event on-chain (challenge), policy Agent Kit (batas + payTo=ENS) + **human approval via native ScheduleSign**, `HcsAuditTrailHook`, 4 agen bersaing/berkoordinasi, bayar data via x402, ERC-8004 Hedera |

### ENS: Best Integration of AI Agents with ENSv2
| Syarat | Bukti |
|---|---|
| ENS obviously improves identity/discoverability, not cosmetic | ENSIP-28 = **daftar pengungkapan yang mengubah angka pendapatan**. Hapus satu akun dari nama, P&L berubah (test) |
| Names registered on Sepolia/Mainnet and resolve (bonus mainnet) | `alih.eth` + 4 subname. Mainnet: stretch |
| Functional, no hard-coded values | klien x402 me-resolve endpoint + `payTo` via UniversalResolverV2 **setiap pembayaran**. Ganti record, aliran uang berubah (test) |
| Live demo link | Vercel |
| Ide sponsor yang terpenuhi: fleet as subtree · EAC delegasi record · MCP/A2A endpoint · link registry onchain · **accounts with signed consent** · payment preferences | fleet = UserRegistry `alih.eth` (spawn = `register`, prune = `AlihRegistry.prune`) · EAC per resolver bisnis untuk key agen · `agent-endpoint[mcp]` · ENSIP-25 ↔ ERC-8004 · ENSIP-28 + proof · ENSIP-31. Satu baris per poin + link tx |

### ParticleCS: Best Governed Agentic App with Bloxchain
| Syarat | Bukti |
|---|---|
| Latest `@bloxchain/contracts` + `@bloxchain/sdk`, official addresses | versi di package.json, katalog `createx-v1.1.0` |
| Deploy ≥1 governed Account on supported network | akun Bloxchain `kopi` + `ramai` (+ akun pembeli) di Sepolia, masing-masing = controller nama bisnisnya |
| Repo: setup, architecture, explorer/tx links | README |
| Video 2–4 min: **allowed AND rejected** action on-chain | adegan 7: tambah pengungkapan ✅, hapus oleh operator ❌ `NoPermission`, approve dini ❌ `BeforeReleaseTime` |
| Builder Feedback Form + note in write-up | form + `FEEDBACK-bloxchain.md` |
| Arah sponsor: multi-actor · agent drafts, human approves · composable | multi-actor: owner manusia + OPERATOR agen + BROADCASTER · coordinated fleet: satu akun per bisnis, controller berpindah saat dijual · review-before-settle: request on-chain agen di-approve manusia di Platform · composable: ENS (identitas) + Hedera (pembayaran) |

---

## 7. Stack dan address (VERIFIKASI `getCode` sebelum dipakai)

- **Hedera**: `@hashgraph/hedera-agent-kit` 4.2 (+ `-ai-sdk`), `@hiero-ledger/sdk`, `@x402/express` + `@x402/hedera` + `@x402/fetch` 2.33, facilitator `https://api.testnet.blocky402.com` (bukan `/v1`; `/supported` 3 Des 21:00: `hedera:testnet` exact, feePayer `0.0.7162784`, `assetTransferMethods` = `cryptoTransfer` **dan `transferExecutor`** (executor `0.0.11141171`, `0.0.11223704`, `0.0.11426068`, `0.0.11712913`), extension `bazaar`. Default kita tetap `cryptoTransfer`), x402 dihargai dalam HBAR (`0.0.0`), Hashio `https://testnet.hashio.io/api` (chain 296), mirror `https://testnet.mirrornode.hedera.com/api/v1`, SaucerSwap V2 SwapRouter `0.0.1414040` + QuoterV2 `0.0.1390002`, pool V2 `0.0.9283328` (USDC `0.0.5449`/WHBAR `0.0.15058`, fee 3000), WHBAR contract `0.0.15057`. HIP-1215 `scheduleCall` di `0x16b` (aktif). Pyth Hermes (HBAR/USD `0x3728e5…dfbd`; on-chain `0xa2aa…5729` basi, pakai Hermes). Akun ECDSA dari portal.hedera.com (terpisah per agen).
  **Agent Kit 4.2.0** (exports `./plugins` `./policies` `./hooks`, peer `@hiero-ledger/sdk ^2.90.1`): plugin `coreAccountPlugin`, `coreConsensusPlugin`, `coreEVMPlugin`, `coreTokenPlugin` (+Query) · pihak ketiga v4: `saucer-swap-plugin` **0.3.1** (export `saucerSwapPlugin`, tool `list_saucerswap_tokens_tool`, `find_saucerswap_token_tool`, `list_saucerswap_pools_tool`, `get_swap_quote_v2_tool`, `swap_v2_tool`, single-hop, tanpa slippage limit), `hak-pyth-plugin` **0.3.0** (rilis 3 Agu 2026; versi 0.2.0 sudah usang, dicek 3 Des malam). REST testnet SaucerSwap `https://test-api.saucerswap.finance` **tanpa API key** (dicek 3 Des: pool #91 `0.0.9283328` USDC/HBAR fee 3000 likuid). ⚠️ Ada token lain bernama "USDC" di testnet (mis. `0.0.11692678`), pakai **hanya `0.0.5449`**. Mode `AUTONOMOUS`/`RETURN_BYTES`. Policy: `AbstractPolicy` (tidak ada spend-limit bawaan, tulis sendiri). Hook: `new HcsAuditTrailHook(tools, topicId)` (teks biasa, tidak jalan di RETURN_BYTES). Tool transfer menerima `schedulingParams`. Tidak ada tool ERC-8004/x402 di kit.
  **Mainnet**: Blocky402 `https://api.blocky402.com` (fee payer `0.0.10571514`), USDC `0.0.456858`, SaucerSwap V2 router `0.0.3949434`, QuoterV2 `0.0.3949424`, WHBAR `0.0.1456986`. Fee: HCS $0.0008, transfer HBAR $0.0001, ContractCreate $1, ScheduleCreate $0.01.
- **ENSv2 Sepolia** (contracts-v2 commit `07e55a0`, deploy 2026-10-01; **bukan address beta dari Batas**). ✅ SPIKE-3 `getCode` 3 Des, semua ada bytecode:
  ETHRegistrar `0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3` · ETHRegistry `0xd4ebcbbdf463c9c45784603db0ddd499bc44a8b4` · UniversalResolverV2 `0x24e1d8e068620b647ca097f961a61055f4f42d72` (proxy library `0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe`) · VerifiableFactory `0xda70306c98e97ece36f997a21368e53298572991` · PermissionedResolverImpl `0x115eb53f0c60696633855f90b138178fb40b2b2c` · UserRegistryImpl `0x9bd8a88719068d09ecee662f36c0e3856708366a` · PublicResolverV2 `0xdc4a563d00f5c3012b699794eb9e13a561be386f` · MockUSDC `0x240b0316df57887dbbe58b586508b19e633a14aa`. Register juga menerima test USDC `0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e`.
  **ABI resolver (source di commit itu)**: `setAddress(bytes name, uint256 coinType, bytes addr)`, `setText(bytes name, string key, string value)`, `setData(...)`, `grantSetterRoles(...)`. Peringatan Discord 6 Nov (`setAddr(node…)`) **tidak berlaku** untuk deployment ini. Tetap ambil ABI dari source pinned, bukan docs. `ens-cli` opsional.
- **Bloxchain**: **`@bloxchain/sdk` 2.0.2** (peer `viem ^2.49.4`, `@bloxchain/contracts ^2.0.0`) + **`@bloxchain/contracts` 2.0.0** (npm, dicek 3 Des malam). Pin persis. Hanya `BasicAccount` via `BasicFactory`. MCP di docs.bloxchain.app hanya untuk docs, tidak ada toolkit agen. Referensi: `scripts/sanity-sdk/provision-account.ts`, `guard-controller/erc20-mint-controller-tests.ts`.
- **Node 22/24** (Agent Kit v4.1.1+ tidak mendukung Node 18/20). Saldo Hedera dibaca dari mirror node (`AccountBalanceQuery` dihapus dari mainnet). x402 Hedera hanya scheme `exact`.
- **ERC-8458** (income statement): `github.com/priors-agents/erc-agent-income-statements`. Statement = `giveFeedback` ERC-8004 (tag `revenues`/`x402.statement`), JSON JCS di calldata (RESOURCES §8).
  **SPIKE-4 (turun jadi stretch, karena x402 dihargai HBAR yang bukan ERC-20)**: ERC-8458 mensyaratkan ERC-20 di chain registry ERC-8004. Opsi: (a) `kopi` didaftarkan di ERC-8004 **Hedera testnet** (chain 296, `0x8004A818…`) dan USDC HTS `0.0.429274` lewat facade ERC-20. Cek apakah transfer x402 (HTS CryptoTransfer) menghasilkan log `Transfer` di `/contracts/results/logs` mirror node. ✅ **Terjawab 3 Des 20:45: YA.** CryptoTransfer native token HTS (`0.0.429274` dan `0.0.5449`) menghasilkan log `Transfer` (topic `0xddf252ad…`) di alamat EVM token (`/contracts/0x…68cda/results/logs`, 15 log terakhir semuanya bertipe CRYPTOTRANSFER). Jadi ERC-8458 **bisa** dipenuhi kalau x402 `kopi` dihargai USDC HTS. Transfer HBAR tidak punya log, jadi harga HBAR tetap = opsi (b). (b) Kalau tidak: statement diterbitkan sebagai profil turunan Hedera (leaf = tx id + consensus ts), dan ditulis jujur sebagai *extension*. Putuskan sebelum Fase A selesai.
- **Mainnet Hedera untuk `kopi` + `audit`** dipertimbangkan serius. Juri: "there will certainly be bias towards [mainnet]".
- **Bloxchain Sepolia** (katalog `createx-v1.1.0`): BasicFactory `0xd0b7fb73518a6f02a06213c909ecb9f410c48da8`, BasicAccount `0xcd82b509a099b69e612ebc8c20bbe9f900b17402`, EngineBlox `0x3500b5a7b73d691b32cec7bb7346dc16e78808a3`. ✅ `getCode` 3 Des. contracts v2.0.0 (2 Des) **tidak** mengganti katalog: docs masih `createx-v1.1.0`. Mint: `initialOwner == msg.sender`, EOA langsung, gas limit 16.777.216. Signature ECDSA (bukan 1271).
- **ERC-8004 di Hedera testnet** (dipakai): `0x8004A818BFB912233c491871b3d84c89A494BD9e` dan `0x8004B663056A597Dffe9eCcC1965A193B7388713` (proxy ERC-1967). ✅ Dicek 3 Des 20:45: **`0x8004A818…` = IdentityRegistry** (`name()` = "AgentIdentity", `getVersion()` = 2.0.0), **`0x8004B663…` = ReputationRegistry** (`getIdentityRegistry()` = `0x8004A818…`, versi 2.0.0). Alamat yang sama juga ada di Sepolia.
- **Infra**: Foundry (kontrak Sepolia + Hedera EVM via Hashio), TypeScript/Node 24 (agen), Next.js di Vercel (web + API). RPC Sepolia: ethpandaops (hindari publicnode). **Jangan beri nama script npm `build`.**
- **Tooling AI** (dicatat di AI_USAGE.md): `hedera-dev/hedera-skills` (jalankan `validate-submission`), `ens-cli --mcp`, OpenZeppelin MCP.

## 8. Struktur repo (dibuat Jum 00:00)

```
contracts/   hedera/{AlihMarket,AlihCourt}.sol · sepolia/AlihRegistry.sol (ENSv2 subname + controller) · test/ (fork Sepolia + fork Hedera)
verifier/    pnl.ts (pure), evidence/{e1,e2,e3}.ts, fixtures/ (respon mirror node yang di-pin)
agents/      kopi.ts, ramai.ts, audit.ts, beli.ts, shared/{x402,hcs,ens,bloxchain,erc8004}.ts
web/         Next.js: / (landing + angka hero live), /biz/[name], /court, API /v1/*, /biz/[name]/.well-known/ucp
docs/        ARCHITECTURE.md, COVERAGE.md (requirement → timestamp video), AI_USAGE.md
FEEDBACK-bloxchain.md · SUBMISSION.md · README.md · PLAN.md · ANALISA.md
```

## 9. Urutan kerja

**Sebelum Jum 00:00 (tanpa kode)**
- [x] Akun Hedera ×5 + faucet Sepolia (RESOURCES §2c). Distribusi ETH ke EOA agen: Jum.
- [x] Baca docs Bloxchain, jawab SPIKE-1 di atas kertas (§4).
- [x] SPIKE-3: alamat lengkap + `getCode` + ABI resolver (§7).
- [x] Nama parent → `alih.eth`.
- [ ] Ikuti workshop ENS (Jum 22:00) dan Feedback Session (Sab 01:00). Siapkan pertanyaan untuk Prem tentang ENSIP-28 sebagai disclosure list.
- [x] Discord: 3 pesan terkirim, semua channel dibaca (RESOURCES §2b). Calon counterparty: deepluckdust, Naysayer.
- [ ] Siapkan rekaman suara: mic, ruangan.

**Fase A: fondasi (prioritas 1, harus jalan dulu)**
1. SPIKE-1b (ENS subname di `AlihRegistry`), SPIKE-5 (HIP-1215), SPIKE-6 (SaucerSwap quote + swap kecil). ~~SPIKE-2~~ ✅ ~~SPIKE-3~~ ✅.
2. Register `alih.eth` + UserRegistry + 4 subname (ke `AlihRegistry`), resolver per bisnis + EAC key agen. Mint akun Bloxchain `kopi` + `ramai`, set sebagai controller. **Buat request time-lock `removeDisclosure` hari Jumat** (matang Sabtu).
3. x402 `kopi` hidup di Hedera (HBAR) + ledger HCS + agen bayar input. Klien x402 me-resolve ENS setiap bayar.
4. Verifier: gross → claimed (ENSIP-28 live) dengan fixture + test.

**Fase B: mekanisme inti**
5. `AlihRegistry` + role OPERATOR Bloxchain (allowed/rejected) + aturan time lock + `prune`.
6. `AlihCourt` (Hedera): bond USDC, challenge, quorum 2-of-3, slash/refund.
7. `AlihMarket` (Hedera): list → bid escrow → acceptBid + `scheduleCall(settle)` → Settled.
8. `ramai` + `audit` end-to-end. **Angka hero dari test.**

**Fase C: pasar dan agen pintar**
9. `beli`: valuasi (P&L teraudit + Hermes) → swap SaucerSwap → bid, lewat Agent Kit dengan policy kustom + `HcsAuditTrailHook` + bid besar via ScheduleCreate 2-of-2. `kopi`: swap untuk bond.
10. Jembatan quorum → `AlihRegistry.transferController`, hapus `accounts[*]`, re-attest, pembayaran berikutnya ke pemilik baru.
10b. `/.well-known/ucp` + Blocky402 bazaar. Direktori opt-in: agen tim lain sebagai `<team>.alih.eth` + audit P&L mereka (mulai Sabtu, setelah tim membalas).
11. ERC-8004 Hedera untuk 4 agen + ENSIP-25. Hasil audit sebagai feedback ERC-8004.

**Fase D: bukti dan presentasi**
12. `readme.test` (setiap address/tx di README dicek ke chain), `deployed.test` (bytecode = build).
13. Web: dashboard live (semua nilai dari chain). Live demo di Vercel.
14. README (pola Batas: 60 detik, masalah, jawaban, matriks kompetitor, live tables, "does not bound", test), SUBMISSION.md, COVERAGE.md.
15. Video: silent cut + narasi suara asli. Form Bloxchain.

**Stretch (kalau semua di atas selesai)**: nama di mainnet (bonus ENS) · CCIP-read: `AlihResolver` (ENSIP-10) di `alih.eth` melayani `*.alih.eth` lewat wildcard, P&L teraudit live sebagai text record · HOL Registry Broker · HCS-14 UAID · ERC-8458 statement untuk `kopi` · E3 allowance · mainnet Hedera · Naysayer sebagai cek pra-swap (kalau endpoint tersedia).

## 10. Risiko dan mitigasi

| Risiko | Mitigasi |
|---|---|
| Ownership transfer Bloxchain punya jebakan meta-tx/recovery | **Dihindari**: yang berpindah adalah `controller[node]` di `AlihRegistry`, bukan owner akun Bloxchain |
| Jembatan Hedera → Sepolia tidak trustless | Quorum 2-of-3 yang sama dengan pengadilan, tx Hedera dikutip, ditulis jujur di "does not bound" |
| Time lock Bloxchain minimal 1 hari | Request dibuat Jumat, di-approve Sabtu. Rekam adegan `BeforeReleaseTime` sebelum matang |
| USDC SaucerSwap ≠ USDC Circle | Pakai `0.0.5449` untuk bond/bid, HBAR untuk x402. Association token di semua akun |
| Dua set kontrak (Hedera + Sepolia) | Kontrak kecil, fork test di dua chain, `deployments/*.json` satu sumber kebenaran |
| Account Bloxchain tidak bisa menerima token nama ENSv2 | Tidak relevan: token nama dipegang `AlihRegistry` |
| Mirip Assay (Lisbon) | Kebaruan = audit *pendapatan* + pengalihan bisnis. Assay disebut terbuka di matriks dan pitch |
| Melabeli tim lain tanpa izin | Direktori hanya opt-in. Tidak ada publikasi P&L tim lain tanpa persetujuan |
| Field mirror node untuk "pembuat akun" | **Sudah dijawab (§4 SPIKE-2)**: tersedia untuk create eksplisit dan auto-create. Lazy-create EVM perlu `from` dari `/contracts/results`, diverifikasi saat build |
| Arbitrase dianggap terpusat | Quorum 2-of-3 + verifier yang bisa dijalankan ulang + hash di HCS. Ditulis jujur di "does not bound" |
| Tidak ada revenue dari tim lain | Outreach Discord sudah dikirim 3 Des. `audit` membayar deepluckdust untuk tracing (0.01 HBAR, endpoint sering mati, jadi wajib ada fallback). Naysayer: DM terkirim 3 Des 16:02, menunggu jawaban. Auditor menjual audit murah ke tim lain. Pemasukan bounty juga dari pihak lain |
| Mock ≠ kontrak asli (bug `getState` di Batas) | **Fork test Sepolia** untuk ENS dan Bloxchain, bukan mock |
| Address salah atau basi | `getCode` di test + `deployment.ts` sebagai satu sumber kebenaran |
| RPC flaky | ethpandaops + retry. Hashio rate limit: batasi polling |
| Scope terlalu besar | Fase A–B = produk minimum yang sudah layak submit. C–D memperkuat. Stretch opsional |

## 11. Pertanyaan terbuka
- Arbitrase: apakah reviewer manusia boleh tim sendiri? (Lebih jujur kalau satu auditor dijalankan tim/peserta lain.)
- ~~Bond dalam MockUSDC?~~ → USDC SaucerSwap `0.0.5449` di Hedera (didapat lewat swap, itulah aksi DeFi-nya).
- ~~Nama parent~~ → **`alih.eth`** (AVAILABLE di Sepolia & mainnet, dicek 3 Des; `market.eth` RESERVED). Cadangan: `alihmarket.eth`.

---

## 12. Runbook jam pertama (Jum 4 Des 00:00–03:00 WIB)
1. `git init` → commit #1: `PLAN.md`, `ANALISA.md`, `RESOURCES.md`, `.gitignore` dengan pesan *"planning artifacts written before the event, no code"*. Buat repo GitHub **publik** `alih`, lalu push.
2. Commit #2: kerangka folder (§8) + `AI_USAGE.md` (isi awal: riset dan docs dibantu AI, keputusan desain milik builder).
3. `forge init contracts` + fork test **SPIKE-1b** (subname `*.alih.eth` di-mint ke `AlihRegistry`, `setText`/`setData` ✅, non-controller ❌) + **SPIKE-5** HIP-1215 di Hedera testnet. Commit.
4. Kirim Sepolia ETH dari wallet utama ke EOA agen. Associate USDC `0.0.5449` di akun Hedera `kopi`, `ramai`, `beli`, `audit`.
4b. Mint akun Bloxchain `kopi`/`ramai`. Owner menandatangani, broadcaster mengirim: (1) `guardConfigBatchRequestAndApprove`: `REGISTER_FUNCTION` ×3 (`addDisclosure` [3,6]; `removeDisclosure`/`setPayTo` [0,1,2]) + `ADD_TARGET_TO_WHITELIST` ×3 ke `AlihRegistry`. (2) `roleConfigBatchRequestAndApprove`: `CREATE_ROLE OPERATOR` → `ADD_WALLET` key agen → `ADD_FUNCTION_TO_ROLE` (OPERATOR: addDisclosure [3] + handler `requestAndApproveExecution` [3]; removeDisclosure/setPayTo [0] + handler `executeWithTimeLock` [0]; OWNER: [1,2]). `handlerForSelectors=[self]`. **Jangan** beri SIGN_META_APPROVE. Lalu **buat request time-lock pertama** (supaya matang Sabtu dini hari) dan import akun di Bloxchain Platform.
5. Register `alih.eth` di Sepolia (commit-reveal, bayar test USDC). Commit tx hash ke `deployments/sepolia.json`.
6. Setelah ±03:00 WIB: tidur. Cek Discord saat bangun.

## 13. Pertanyaan untuk workshop ENS (Jum 22:00 WIB, Prem + Kevin)
1. ENSIP-28 sebagai **disclosure list**: apakah ada rencana ENS untuk "negative" record (akun yang TIDAK terkait)? Kalau tidak ada, auditor yang menanggungnya, dan itu memang desain kita.
2. Subname di bawah `alih.eth` yang token + role-nya dipegang kontrak (`AlihRegistry`), dan controller bisnis berganti saat dijual: ada jebakan EAC atau cache resolver yang perlu diperhatikan?
6. ENSIP-25 dengan registry ERC-8004 di **chain lain** (Hedera 296) lewat ERC-7930: apakah itu dianggap valid oleh tooling ENS?
3. Apakah resolver per-nama (VerifiableFactory) atau satu PermissionedResolver bersama untuk 4 subname lebih disukai juri?
4. Bonus mainnet: apakah nama mainnet yang hanya *mirror* (record sama, tanpa logika) sudah dihitung?
5. Goldsky indexing ENSv2: cara resmi untuk enumerasi semua subname `*.alih.eth` (direktori agen)?

## 14. Form submit (draft)
- **Nama**: Alih
- **Short description (20–100 char)**, pilih satu:
  - "Auditable agent revenue, with a bond on the line, so agent businesses can change hands." (87)
  - "Agents lie about revenue. Alih audits it, bonds it, and lets the business be sold on it." (88)
- **Tech stack**: Solidity/Foundry, TypeScript/Node 24, Next.js (Vercel), Hedera Agent Kit, x402 (Blocky402), Hedera Mirror Node + HCS + HIP-1215 Schedule, SaucerSwap V2, Pyth Hermes, ENSv2 (Sepolia, ENSIP-25/26/28/31), Bloxchain BasicAccount, ERC-8004.
- **Logo/cover**: kata "alih" + panah berputar (pengalihan). Dibuat Minggu siang, bukan prioritas.
- **Screenshot (3–6)**: P&L teraudit `ramai` (30 → 3), challenge + slash tx, records ENS `kopi.alih.eth`, revert Bloxchain `NoPermission`/`BeforeReleaseTime` (allowed vs rejected), dashboard pengalihan `kopi`.

---

## 15. Persiapan sebelum Jumat (tanpa kode, dicek 3 Des malam)

**Sudah beres**
- [x] Akun Hedera ×5 berisi ±1000 ℏ. `beli`/`ramai` juga memegang token lama `0.0.10523367` (sisa Batas, abaikan).
- [x] Versi dependensi dipin: Agent Kit 4.2.0, `saucer-swap-plugin` 0.3.1, `@bloxchain/sdk` 2.0.2 + contracts 2.0.0, `hiero-contracts` v0.2.0.
- [x] Halaman prize keempat sponsor dibaca verbatim. Komunitas sponsor sudah di-join (Hedera Discord, Telegram ENS Developers).
- [x] Desain dikunci: EAC per resolver, prune, Agent Kit policy, schedule 2-of-2, UCP, tool swap sendiri.

**Masih terbuka (bukan kode, bisa dikerjakan sekarang atau Jumat awal)**
- [ ] **Sepolia ETH**: semua EOA agen masih 0. Wallet utama punya 0.1 ETH (cukup: gas Sepolia ±24 wei). Faucet ETHGlobal bisa diklaim ulang besok. Distribusi Jumat 00:05.
- [ ] **Reviewer quorum 2-of-3**: `audit`, auditor kedua (EOA terpisah), dan manusia (wallet utama). Lebih jujur kalau satu reviewer dari peserta lain. Tanya di Discord setelah kickoff.
- [ ] **Counterparty**: Spread (Ayomiposi) akan DM setelah kickoff. Naysayer belum membalas. deepluckdust sudah ada. Target ≥2 tim eksternal yang membayar atau dibayar.
- [ ] **Rekaman**: mic + ruangan sepi. Naskah di bawah, dibaca dengan suara sendiri (TTS dilarang).
- [ ] **Feedback form Bloxchain** (https://forms.gle/DKkTisEkeEeh7nay7): isi Minggu, catat di write-up.

### Naskah narasi (draf, ±520 kata ≈ 3:45, adegan = §5)
1. *(cold open)* "This agent claims it earned thirty HBAR this week. Alih says three. The other twenty-seven came from two wallets its owner created and funded, and its bond just paid the auditor who proved it."
2. "x402 volume looks huge, but filters show most of it is agents paying themselves. Even the new income-statement standard, ERC-8458, admits it can't tell an owner's second wallet from a customer. If you can't trust revenue, you can't price, fund, or buy an agent business."
3. "Meet kopi.alih.eth. It sells an HBAR risk brief over x402 on Hedera. Every client resolves its endpoint and payment address from ENS on every call, and every payment lands in an HCS ledger."
4. "Its ENS name lists every account it operates, each with signed consent under ENSIP-28. Payments from those accounts don't count as revenue. The name also links its ERC-8004 identity on Hedera and its payment preference."
5. "Now ramai lists itself for sale. It swaps HBAR for USDC on SaucerSwap to post a bond. The buyer agent prices it on audited revenue, not claims, swaps for USDC, and bids. Its policy blocks a bid over its limit, so that one becomes a scheduled transaction its human co-signs. Accepting the bid schedules settlement on Hedera itself, no keeper."
6. "The auditor traces the payers on the mirror node: who created each account, and where its money came from. Two hidden wallets. Two of three reviewers sign. The bond is slashed to the auditor, the buyer is refunded, and the scheduled settlement is deleted. ramai is pruned from the directory."
7. "Could ramai's agent just delete those accounts from its name first? No. Its Bloxchain account lets the agent add disclosures, but removing one needs the human owner after a one-day time lock. The agent tries: NoPermission. The owner approves early: BeforeReleaseTime. Yesterday's request, approved today in the Bloxchain app: allowed. And the agent key can update its own endpoint through ENS access control, but writing the account list reverts."
8. "Other teams' agents opted in. Here is their audited P&L, and their audit fees are revenue we didn't pay ourselves."
9. "kopi sells clean. Settlement runs on schedule, control of the name moves to the buyer, the seller's accounts are cleared, and the very next x402 payment goes to the new owner without changing a line of client code."
10. "Alih: auditable agent revenue, with a bond on the line, so agent businesses can change hands. Live at the link below."
