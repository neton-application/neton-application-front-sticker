# Sticker frontend contract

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

Packs: `{id,packId,name,authorId,version,publicationState,stickers,coverId,createdAt}`.
Sticker: `{stickerId,key,emoji,width,height,mimeType,size,imageUrl}`. Count/bytes
are derived from stickers, not invented wire fields. Names use editable locale /
value rows; wire format remains a Map. Duplicate/invalid locale tags and empty
values are rejected. Pack CRUD sends only PackWrite fields.

## Upload and lifecycle

- /pack/import: multipart `file` ZIP + `authorId`.
- /pack/make: multipart `file` PNG/WebP + `authorId,packId,name,version,key`;
  name is JSON Map. Creates a new single-image pack/version, or fills an existing empty draft with matching author/name (James confirmed). Never appends to a populated version.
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

Never render backend imageUrl directly. Read `/admin/sticker/resource/get/{id}`
with fetch + credentials:include and the shared backend base/CSRF header. Validate
successful image content-type, create a Blob URL, revoke on image change/drawer
close/unmount, abort pending requests. Only one selected resource is fetched,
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
authorId/name match and no resources/input digest exist. Empty-draft row actions
prepopulate the form; ZIP manifests must match the displayed target. No
crop/editor or async job protocol is claimed.
