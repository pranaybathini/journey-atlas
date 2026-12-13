/** Site-wide settings for the Journey Atlas site. */
export const site = {
  name: "Journey Atlas",
  url: (
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.NODE_ENV === "production"
      ? "https://journeyatlas.pranaybathini.com"
      : "http://localhost:3000")
  ).replace(/\/$/, ""),
  npmUrl: "https://www.npmjs.com/package/journey-atlas",
  githubUrl: "https://github.com/pranaybathini/journey-atlas",
  buddyUrl: "https://spritebuddy.pranaybathini.com",
  homeUrl: "https://pranaybathini.com",
  homeHost: "pranaybathini.com",
  supportUrl: "https://pranaybathini.com/support",
  version: "0.3.0",
  description:
    "Turn any journey into a scroll story on a 3D globe. List your places in one JSON file and readers watch the globe fly from stop to stop while a guide tells the story. React, free and open source.",
};

export const INSTALL =
  "npm i journey-atlas react react-dom three@0.170 @react-three/fiber@9 @react-three/drei@10 framer-motion@12";
