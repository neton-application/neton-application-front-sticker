import { defineFrontModule } from "@neton/application-front-contract";

export default defineFrontModule({
  id: "sticker",
  contractVersion: "1.0.0",
  locales: [{ lang: "zh-CN", entry: "zh-CN" }, { lang: "en-US", entry: "en-US" }],
  pages: [
    { key: "sticker/author/index", path: "/sticker/author", entry: "author-list", rendering: "client" },
    { key: "sticker/pack/index", path: "/sticker/pack", entry: "pack-list", rendering: "client" },
  ],
});
