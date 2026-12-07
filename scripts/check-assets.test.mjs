// The demo earth texture must really be an equirectangular Earth: known places must be the right
// kind of colour at their latitude and longitude. A wrong or flipped image fails here, not in review.
import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";

const FILE = "apps/demo/public/journey/earth.webp";

async function sampler() {
  const { data, info } = await sharp(FILE)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return (lat, lon) => {
    const x = Math.min(info.width - 1, Math.floor(((lon + 180) / 360) * info.width));
    const y = Math.min(info.height - 1, Math.floor(((90 - lat) / 180) * info.height));
    const i = (y * info.width + x) * info.channels;
    return { r: data[i], g: data[i + 1], b: data[i + 2] };
  };
}

const isWater = ({ r, g, b }) => b > r + 8 && b >= g - 5;
const isLand = (c) => !isWater(c);

test("texture is 2:1 equirectangular", async () => {
  const { width, height } = await sharp(FILE).metadata();
  assert.equal(width, height * 2);
});

test("known places are the right kind of surface", async () => {
  const at = await sampler();
  const water = {
    "mid Pacific": [0, -150],
    "north Atlantic": [30, -40],
    "Indian Ocean": [-20, 80],
  };
  const land = {
    Sahara: [23, 12],
    Nairobi: [-1.3, 36.8],
    Marrakesh: [31.6, -8],
    Siberia: [62, 100],
    Australia: [-25, 134],
  };
  for (const [name, [lat, lon]] of Object.entries(water))
    assert.ok(isWater(at(lat, lon)), `${name} should be water`);
  for (const [name, [lat, lon]] of Object.entries(land))
    assert.ok(isLand(at(lat, lon)), `${name} should be land`);
});

test("the Sahara is warm and the Amazon is green (not flipped or channel-swapped)", async () => {
  const at = await sampler();
  const sahara = at(23, 12);
  assert.ok(sahara.r > sahara.b, "Sahara should be reddish/tan");
  const amazon = at(-5, -60);
  assert.ok(amazon.g > amazon.r && amazon.g > amazon.b, "Amazon should be green");
});
