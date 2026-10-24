# Sticker frontend contract

## Current V005 Acceptance

Current component and rebuilt full-shell flows passed against a fresh independent
V005 fixture on55488. Existing admin DTOs/routes remain compatible with the new
backend snapshot-on-publication behavior. Browser coverage includes author/draft
creation, editing and deletion, PNG make, ZIP import/default metadata, publication,
offline, private Blob preview, failure retention and read-only UI. Actual HTTP
RBAC checks assert403 for every existing author/pack write route with READONLY,
and401 for account/refresh identities (30 checks per flow). This is not merely
button hiding. The private fixture handoff must match the exact DB and origin;
shared catalog ports55479/55481 are rejected before any write. See the current
`output/closure-v005/report.json` receipt and README for evidence/exclusions.

Aligned with `../privchat-application-module-sticker/docs/API.md` and James's
2026-10-21 coordination: PackDto uses `publicationState:1|2|3`; author status
remains 0/1. This file records frontend integration, not backend acceptance.

## Transport

All requests use `/admin/sticker`, existing admin realm cookie authentication,
CSRF header and runtime error envelopes. No C-end write routes or token store.
IDs are strings throughout. Page requests use pageNo/pageSize only (no keyword).
Response data is `{list,total,page,size,totalPages}`. POST creates, PUT updates,
DELETE deletes. Runtime envelopes are not unwrapped by a second client.

Authors: `{id,name,bio,status}`. /author/page and /author/simple-list require
sticker:author:query. Create/update/delete use corresponding granular permissions.
The author picker shows name + ID, disables inactive options, and does not fetch
or permit submission without author:query. Missing permission is explained.

Packs: `{id,packId,name,authorId,version,publicationState,stickers,coverId,createdAt,coverImageUrl,defaultInstall}`.
Sticker: `{stickerId,key,emoji,width,height,mimeType,size,imageUrl}`. Count/bytes
are derived from stickers, not invented wire fields. Names use editable locale /
value rows; wire format remains a Map. Duplicate/invalid locale tags and empty
values are rejected. Pack CRUD sends only PackWrite fields.

### Independent Packs And Default Policy

McClintock's additive contract (2026-10-24): `coverImageUrl:string|null` and
`defaultInstall:0|1` are returned by PackDto. PackWrite accepts `defaultInstall`
(integer 0/1, omitted on older clients means 0). New drafts in this UI explicitly
send 0. Editing copies the saved integer flag, including 1, and never silently
resets it while changing names. Only drafts can change this policy; publishing
uses the existing `{id}` action and saved metadata, not a separate flag override.

The Apple catalog is 21 independent packs, not emoji category filters: only
`apple-smileys-emotion` (171 stickers) defaults to 1; the other 20 are opt-in.
The admin UI does not hard-code these pack IDs into mutation rules, seed packs,
install client-side defaults, or change permissions. Administrators review each
pack's name, own cover, count and default policy before publication. The server
owns account default initialization and persistent uninstall choices.

## Upload and lifecycle

- /pack/import: multipart `file` ZIP + `authorId`. The server parses optional
  manifest `default_install` (integer 0/1, omitted means 0); the form does not add
  an override or parse ZIP metadata as a security boundary. The refreshed draft
  displays the server-returned default policy and cover before publication.
- /pack/make: multipart `file` PNG/WebP + `authorId,packId,name,version,key,defaultInstall`;
  name is JSON Map; defaultInstall is the text encoding of integer 0 or 1.
  Creates a new single-image pack/version, or fills an existing empty draft with
  matching author/name/default policy. Never appends to a populated version.
- /pack/publish, /pack/offline: POST `{id}` only.
- /pack/delete/{id}: DELETE, draft only.

Permissions are sticker:pack:query/create/update/delete/import/make/publish/offline.
UI permits editing/deleting only drafts; publishes only nonempty drafts; takes
only published packs offline. Offline cannot republish. All transitions remain
server-authoritative. Confirmation drawers explain resource-retention semantics.

Uploads do not auto-publish. Complete import deduplication is backend
packId/version + digest, not an invented Idempotency-Key contract. Same version
with different bytes conflicts. Writes are never automatically retried.

## Private previews

### Sticker v1 constraints

Every image (including ZIP resources) has positive integer width and height,
each at most 512 px. This is a bounding box, not an exact square: 320x180,
512x256 and 512x512 are valid; either dimension of 513 is invalid. Keep original
dimensions/aspect ratio; do not upscale, pad, crop or silently transform uploads.
Every static or dynamic image must be at most 500 KiB = 512,000 bytes.
Static resources may be PNG or WebP; 100 KiB is advisory, not a rejection limit.
Dynamic resources must be Animated WebP (not APNG/GIF), with one animation cycle at most
3,000 ms, at most 90 frames and at most 30 fps. Every encoded frame duration
must be an integer >=34 ms; zero, shorter or fractional durations are invalid.
These are simultaneous ceilings, not required target sizes/frame counts.

The make form checks every image's file size before reading or decoding it,
preflights actual PNG/WebP container signatures (not filename or
declared MIME), rejects detected APNG,
and decodes browser-native dimensions before submitting. Failures retain form
inputs and do not send a request. The browser does not claim to validate animation
timing, frame count/rate, complete container integrity, or ZIP entries. Those
checks are explicitly deferred to the server, including when browser animation
inspection is unavailable. A successful preflight or preview is not acceptance.
The server owns independent parsing and structural validation of resources at
make/import ingress, including animation timing and frame limits. This does not
claim full codec decoding or repeated resource decoding on publication.
Client checks are UX only, never a security boundary. Image preflight adds no
wire fields, consumer upload endpoints or backend changes.
Previews preserve aspect ratio and natural size, shrinking only to fit available
space, without generating padded or enlarged resources.

Never render backend imageUrl or coverImageUrl directly. Admin coverImageUrl
must match `/admin/sticker/resource/get/{positive-decimal-id}` exactly; absolute,
foreign, tokenized, traversal and malformed URLs are rejected without fetching.
The cover need not be the first sticker or even a selected sticker: its own
resource is displayed from the DTO, including in pack rows and preview drawers.
No cover is shown as an explicit empty state, not a fabricated asset.
Read `/admin/sticker/resource/get/{id}`
with fetch + credentials:include and the shared backend base/CSRF header. Validate
successful image content-type, create a Blob URL, revoke on image change/drawer
close/unmount, abort pending requests. Only page covers and the selected resource are fetched,
not all pack assets. No public draft URLs or bearer-token storage are created.

## Shell

Module sticker. Components sticker/author/index and sticker/pack/index, routes
/sticker/author and /sticker/pack. Backend owns menu seeds and admin permissions.
Registry generation does not grant privileges or fabricate navigation entries.

## Remaining integration gates

Backend must validate uploads, identity/permissions, monotonic versions,
concurrent transitions, storage completeness, source privacy and retention.
Frontend tests prove request composition/presentation policies, not those server
properties. API/DB/browser business acceptance requires the running backend.

Empty drafts can be filled via make/import at the same packId/version, provided
authorId/name/defaultInstall match and no resources/input digest exist. Empty-draft row actions
prepopulate the form; ZIP manifests must match the displayed target. No
crop/editor or async job protocol is claimed.
