# Security Specification — Pangea Bocas Gift Exchange

## 1. Data Invariants
1. Every `Exchange` has a verified `ownerId` matching `request.auth.uid` (or bootstrapped admin `info@pangeabocas.com` with `email_verified == true`).
2. Every `Participant` under `/exchanges/{exchangeId}/participants/{participantId}` must belong to an existing (or atomically created) parent `Exchange` and match its `exchangeId` and `ownerId`.
3. Every `GiftToken` in `/tokens/{tokenId}` has 1 or 2 recipients; when 2 recipients are present, `recipients[0] != recipients[1]`, and no giver can be assigned to themselves (`recipients[0] != giverName`).
4. Unauthenticated users with a secret `tokenId` may `get` only that single `GiftToken` document and may ONLY transition `revealedAt` from `null` to `request.time` once; they can never `list` `/tokens` or read `/exchanges`.
5. Server timestamps (`request.time`) are strictly enforced on `createdAt` and `updatedAt`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated List Scrape (`/tokens`)**: Unauthenticated `list` query on `/tokens` -> `PERMISSION_DENIED`.
2. **Unauthenticated Exchange Read (`/exchanges/{id}`)**: Unauthenticated `get` or `list` on `/exchanges` -> `PERMISSION_DENIED`.
3. **Cross-Tenant Read**: Signed-in verified user B attempts `get` on Exchange owned by user A -> `PERMISSION_DENIED`.
4. **Unverified Email Spoof**: Signed-in user with `email: "info@pangeabocas.com"` and `email_verified: false` attempts admin read/write -> `PERMISSION_DENIED`.
5. **Shadow Field Injection on Exchange**: Owner creates Exchange with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Creating `/tokens/<150-char-invalid-id!@#>` -> `PERMISSION_DENIED`.
7. **Self-Assignment Tampering**: Creating a `GiftToken` where `giverName == recipients[0]` -> `PERMISSION_DENIED`.
8. **Duplicate Recipient Tampering**: Creating a `GiftToken` with `recipients: ["Samu", "Samu"]` -> `PERMISSION_DENIED`.
9. **Recipient Tampering via Reveal Update**: Participant with token tries to update `recipients` alongside `revealedAt` -> `PERMISSION_DENIED`.
10. **Double-Reveal Replay**: Participant tries to overwrite `revealedAt` after it is already non-null -> `PERMISSION_DENIED`.
11. **Client-Spoofed Timestamp**: Owner creates Participant with backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
12. **Orphaned Participant Creation**: Creating a Participant under a non-existent `exchangeId` -> `PERMISSION_DENIED`.
