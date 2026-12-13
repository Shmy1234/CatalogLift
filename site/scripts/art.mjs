import sharp from "sharp";
const dir = "public/brand/";
const image = (svg) => Buffer.from(svg);
const bg = image(
  '<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#faf9f4"/><text fill="#252c25" x="80" y="320" font-size="98" font-family="Georgia">CatalogLift</text><text x="84" y="392" font-size="38" fill="#366348" font-family="Arial">Search before the first click</text></svg>',
);
await sharp(bg)
  .composite([
    { input: dir + "180.png", top: 52, left: 70 },
    {
      input: await sharp(dir + "mug.svg", { density: 160 })
        .resize(440)
        .png()
        .toBuffer(),
      top: 125,
      left: 695,
    },
  ])
  .png()
  .toFile(dir + "share.png");
